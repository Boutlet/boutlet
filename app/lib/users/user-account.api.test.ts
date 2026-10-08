import assert from 'node:assert/strict';
import { it } from 'node:test';

import { deleteAccount, matchesDeletionHandle } from './user-account.api';

it('requires the exact current handle before sending any deletion request', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ deleted: true }),
  );
  for (const confirmation of [
    '',
    'other',
    '@reviewer',
    ' reviewer',
    'reviewer ',
    'Reviewer',
  ]) {
    assert.equal(matchesDeletionHandle('reviewer', confirmation), false);
    await assert.rejects(
      deleteAccount('reviewer', confirmation, new AbortController().signal),
      /handle/,
    );
  }
  await assert.rejects(deleteAccount('', '', new AbortController().signal), /handle/);
  assert.equal(matchesDeletionHandle('reviewer', 'reviewer'), true);
  assert.equal(fetch.mock.callCount(), 0);
});

it('uses the existing cookie-authenticated account deletion contract', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, init: RequestInit) => {
      assert.equal(url, '/api/users/me');
      assert.equal(init.method, 'DELETE');
      assert.equal(init.credentials, 'include');
      assert.equal(init.cache, 'no-store');
      assert.equal(init.redirect, 'error');
      assert.equal(new Headers(init.headers).get('Content-Type'), 'application/json');
      assert.deepEqual(JSON.parse(init.body as string), { confirmation: 'DELETE' });
      assert.ok(init.signal instanceof AbortSignal);
      return Response.json({ deleted: true });
    },
  );
  await deleteAccount('reviewer', 'reviewer', new AbortController().signal);
  assert.equal(fetch.mock.callCount(), 1);
});

it('does not treat HTML, invalid success bodies or server failures as deletion success', async (t) => {
  let response: Response;
  t.mock.method(globalThis, 'fetch', async () => response);
  for (response of [
    Response.json({ deleted: false }),
    Response.json({ deleted: 'true' }),
    Response.json({}),
    Response.json(null),
    Response.json([]),
    new Response('<html>Login</html>', { headers: { 'Content-Type': 'text/html' } }),
    Response.json({ error: 'failed' }, { status: 500 }),
  ]) {
    await assert.rejects(
      deleteAccount('reviewer', 'reviewer', new AbortController().signal),
      /confirm your account deletion request/,
    );
  }
  for (const [status, message] of [
    [401, /log in again/],
    [403, /Refresh the page/],
    [409, /account has changed/],
  ] as const) {
    response = Response.json({}, { status });
    await assert.rejects(
      deleteAccount('reviewer', 'reviewer', new AbortController().signal),
      message,
    );
  }
});

it('reports network failure without automatically retrying account deletion', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Network unavailable');
  });
  await assert.rejects(
    deleteAccount('reviewer', 'reviewer', new AbortController().signal),
    /confirm your account deletion request/,
  );
  assert.equal(fetch.mock.callCount(), 1);
});

it('does not send pre-aborted requests or accept a late response after cancellation', async (t) => {
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    controller.abort();
    return Response.json({ deleted: true });
  });
  await assert.rejects(deleteAccount('reviewer', 'reviewer', AbortSignal.abort()), {
    name: 'AbortError',
  });
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(deleteAccount('reviewer', 'reviewer', controller.signal), {
    name: 'AbortError',
  });
});
