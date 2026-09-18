import assert from 'node:assert/strict';
import { it } from 'node:test';

import { listBlockedUsers, unblockUser } from './blocked-users.api';

const page = {
  viewerId: 'viewer',
  items: [
    {
      id: 'target',
      handle: 'target',
      displayName: 'Target',
      currentAvatar: null,
      blockedAt: '2026-09-18T00:00:00.000Z',
    },
  ],
  cursor: null,
};
it('sends private cookie-authenticated list and unblock requests to the Server API', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, init: RequestInit) => {
      assert.equal(init.credentials, 'include');
      assert.equal(init.cache, 'no-store');
      assert.equal(init.redirect, 'error');
      if (init.method === 'GET') {
        const query = new URL(url, 'https://boutlet.test').searchParams;
        assert.equal(query.get('limit'), '20');
        assert.equal(query.get('cursor'), 'cursor/+=');
        assert.equal(query.has('viewerId'), false);
        return Response.json(page);
      }
      assert.equal(init.method, 'DELETE');
      assert.equal(url, '/api/users/target/block');
      return Response.json({ userId: 'target', blocked: false });
    },
  );
  assert.deepEqual(
    await listBlockedUsers('viewer', 'cursor/+=', new AbortController().signal),
    page,
  );
  await unblockUser('target', new AbortController().signal);
  assert.equal(fetch.mock.callCount(), 2);
});
it('never accepts another account’s list, malformed pages or a repeating cursor', async (t) => {
  let value: unknown;
  t.mock.method(globalThis, 'fetch', async () => Response.json(value));
  for (value of [
    { ...page, viewerId: 'other' },
    {},
    null,
    { ...page, items: [null] },
    { ...page, cursor: 'same' },
  ])
    await assert.rejects(
      listBlockedUsers('viewer', 'same', new AbortController().signal),
    );
});
it('keeps failed and incorrect unblock responses as errors without retries', async (t) => {
  let response: Response;
  const fetch = t.mock.method(globalThis, 'fetch', async () => response);
  for (response of [
    Response.json({ userId: 'other', blocked: false }),
    Response.json({ userId: 'target', blocked: true }),
    new Response('error', { status: 500 }),
    new Response('<html>Login</html>'),
  ])
    await assert.rejects(unblockUser('target', new AbortController().signal));
  assert.equal(fetch.mock.callCount(), 4);
  response = Response.json({}, { status: 401 });
  await assert.rejects(listBlockedUsers('viewer', null, new AbortController().signal), {
    status: 401,
  });
});
it('does not send invalid or aborted requests or accept a response after cancellation', async (t) => {
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    controller.abort();
    return Response.json(page);
  });
  await assert.rejects(unblockUser('../other', controller.signal));
  await assert.rejects(listBlockedUsers('viewer', null, AbortSignal.abort()));
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(listBlockedUsers('viewer', null, controller.signal), {
    name: 'AbortError',
  });
});
