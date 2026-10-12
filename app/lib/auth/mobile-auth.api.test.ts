import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import {
  completeMobileAuth,
  prepareMobileAuth,
  revokeAppleSession,
} from './mobile-auth.api';

const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
afterEach(() => {
  mock.restoreAll();
  if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
  else Reflect.deleteProperty(globalThis, 'window');
});
const prepared = { transactionId: 't'.repeat(43), nonce: 'a'.repeat(64) };
const prepare = {
  provider: 'google' as const,
  challenge: 'b'.repeat(64),
  returnPath: '/posts/p',
};
const complete = {
  transactionId: prepared.transactionId,
  verifier: 'b'.repeat(64),
  code: 'c'.repeat(43),
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const signal = () => new AbortController().signal;
function installWindow() {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { origin: 'https://www.boutlet.io' } },
  });
}

test('prepare/complete use fixed cookie-bearing endpoints and refuse redirects', async () => {
  installWindow();
  const paths: string[] = [];
  mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
    paths.push(path);
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'include');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'error');
    assert.equal(new Headers(options.headers).get('Content-Type'), 'application/json');
    assert.deepEqual(
      JSON.parse(options.body as string),
      path.endsWith('transactions') ? prepare : complete,
    );
    return json(path.endsWith('transactions') ? prepared : { redirect: '/posts/p' });
  });
  assert.deepEqual(await prepareMobileAuth(prepare, signal()), prepared);
  assert.deepEqual(await completeMobileAuth(complete, signal()), {
    redirect: '/posts/p',
  });
  assert.deepEqual(paths, ['/auth/mobile/transactions', '/auth/mobile/complete']);
});

test('malformed auth responses and unsafe redirect destinations are rejected', async () => {
  installWindow();
  const responses = [
    json({ transactionId: 'short', nonce: prepared.nonce }),
    json({ ...prepared, nonce: 'short' }),
    new Response('<html/>'),
    ...['//evil.test', '/auth/google', '/api/users', 'javascript:alert(1)'].map(
      (redirect) => json({ redirect }),
    ),
  ];
  mock.method(globalThis, 'fetch', async () => responses.shift());
  for (let i = 0; i < 3; i++)
    await assert.rejects(prepareMobileAuth(prepare, signal()), /AUTH_INVALID_RESPONSE/);
  for (let i = 0; i < 4; i++)
    await assert.rejects(completeMobileAuth(complete, signal()), /AUTH_INVALID_RESPONSE/);
});

test('account-link conflicts are actionable while internal server errors stay private', async () => {
  mock.method(globalThis, 'fetch', async () =>
    json(
      { error: { message: 'Use the sign-in method already linked to this account' } },
      403,
    ),
  );
  await assert.rejects(
    completeMobileAuth(complete, signal()),
    /AUTH_ACCOUNT_LINK_REQUIRED/,
  );
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () =>
    json({ error: { message: 'private database detail' } }, 500),
  );
  await assert.rejects(completeMobileAuth(complete, signal()), /AUTH_REQUEST_FAILED/);
});

test('aborted/late responses cannot finish an obsolete document authentication request', async () => {
  const abort = new AbortController();
  const fetch = mock.method(globalThis, 'fetch', async () => {
    abort.abort();
    return json(prepared);
  });
  await assert.rejects(prepareMobileAuth(prepare, abort.signal), /abort/i);
  await assert.rejects(prepareMobileAuth(prepare, abort.signal), /abort/i);
  assert.equal(fetch.mock.callCount(), 1);
});

test('the bridge HTTP deadline rejects even a valid late response', async () => {
  const timeout = new AbortController();
  mock.method(AbortSignal, 'timeout', (duration: number) => {
    assert.equal(duration, 20_000);
    return timeout.signal;
  });
  const fetch = mock.method(globalThis, 'fetch', async () => {
    timeout.abort();
    return json(prepared);
  });
  await assert.rejects(prepareMobileAuth(prepare, signal()), /AUTH_REQUEST_TIMEOUT/);
  assert.equal(fetch.mock.callCount(), 1);
});

test('Apple revocation uses the cookie endpoint and returns no credentials or unrelated response fields', async () => {
  const payload = { identifier: '000123.abcdef.456' };
  mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
    assert.equal(path, '/auth/mobile/apple/session/revoke');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'include');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    assert.deepEqual(JSON.parse(options.body as string), payload);
    return json({ revoked: true, refreshToken: 'never-expose' });
  });
  assert.deepEqual(await revokeAppleSession(payload, signal()), { revoked: true });
});

test('Apple revocation rejects malformed responses and preserves the actionable public-email error', async () => {
  const responses = [
    json({ revoked: 'true' }),
    json({ error: { message: 'APPLE_PUBLIC_EMAIL_REQUIRED' } }, 403),
  ];
  mock.method(globalThis, 'fetch', async () => responses.shift());
  await assert.rejects(
    revokeAppleSession({ identifier: 'apple-user' }, signal()),
    /AUTH_INVALID_RESPONSE/,
  );
  await assert.rejects(
    prepareMobileAuth({ ...prepare, provider: 'apple' }, signal()),
    /APPLE_PUBLIC_EMAIL_REQUIRED/,
  );
});

test('Apple public-email error mapping uses the stable code when the server supplies a human message', async () => {
  mock.method(globalThis, 'fetch', async () =>
    json(
      {
        error: {
          code: 'APPLE_PUBLIC_EMAIL_REQUIRED',
          message: 'Apple sign-in requires a verified public email address.',
        },
      },
      403,
    ),
  );
  await assert.rejects(
    prepareMobileAuth({ ...prepare, provider: 'apple' }, signal()),
    /APPLE_PUBLIC_EMAIL_REQUIRED/,
  );
});
