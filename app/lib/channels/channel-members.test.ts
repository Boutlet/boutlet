import assert from 'node:assert/strict';
import { it } from 'node:test';

import { channelMemberLeave } from '~/lib/api/channels/channel-members.api';

it('leaves through the existing cookie-authenticated DELETE API and passes cancellation', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  const controller = new AbortController();
  let calls = 0;
  globalThis.fetch = async (input, init) => {
    calls += 1;
    assert.equal(input, '/api/channels/channel/members');
    assert.equal(init?.method, 'DELETE');
    assert.equal(init?.credentials, 'include');
    assert.equal(init?.signal, controller.signal);
    return Response.json({
      channelId: 'channel',
      userId: 'viewer',
      status: 'LEFT',
      role: 'MEMBER',
    });
  };
  const result = await channelMemberLeave('channel', controller.signal);
  assert.equal(calls, 1);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.data.status, 'LEFT');
});

it('preserves authentication and ownership errors without reporting a successful leave', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  for (const status of [401, 403, 409, 500]) {
    globalThis.fetch = async () =>
      Response.json({ error: { message: 'Leave rejected' } }, { status });
    const result = await channelMemberLeave('channel');
    assert.equal(result.ok, false);
    assert.equal(result.status, status);
  }
});

it('supports cancellation of a pending leave request', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  const controller = new AbortController();
  globalThis.fetch = (_, init) =>
    new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), {
        once: true,
      });
    });
  const pending = channelMemberLeave('channel', controller.signal);
  controller.abort();
  const result = await pending;
  assert.equal(result.ok, false);
});
