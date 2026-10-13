import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import { ValidityStatus } from '~/common/constants';
import { NativeAuthController } from '~/lib/native/auth-controller';

import {
  AuthError,
  logout,
  sendEmailCode,
  startOAuth,
  verifyEmailCode,
} from './auth.api';
import {
  completeMobileAuth,
  mobileAuthApi,
  prepareMobileAuth,
  revokeAppleSession,
} from './mobile-auth.api';
import { checkHandle, registerAccount, RegisterError } from './register.api';

function oldWebView(t: TestContext, withoutReason = false) {
  const properties: [object, string][] = [
    [AbortSignal, 'any'],
    [AbortSignal, 'timeout'],
    [AbortSignal.prototype, 'throwIfAborted'],
    ...(withoutReason ? [[AbortSignal.prototype, 'reason'] as [object, string]] : []),
  ];
  for (const [object, key] of properties) {
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    Reflect.deleteProperty(object, key);
    t.after(() => {
      if (descriptor) Object.defineProperty(object, key, descriptor);
    });
  }
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { origin: 'https://www.boutlet.io' } },
  });
  t.after(() => {
    if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  });
}

const json = (data: unknown) =>
  new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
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
const challenge = {
  ok: true,
  mode: 'code',
  email: 'user@example.invalid',
  requestId: 'a'.repeat(43),
  expiresIn: 180,
  resendAfter: 60,
};
const verify = { email: challenge.email, requestId: challenge.requestId, code: '000007' };

const requests = [
  {
    name: 'Google bridge preparation',
    path: '/auth/mobile/transactions',
    method: 'POST',
    timeout: 20_000,
    data: prepared,
    result: prepared,
    run: (signal: AbortSignal) => prepareMobileAuth(prepare, signal),
  },
  {
    name: 'Apple bridge preparation',
    path: '/auth/mobile/transactions',
    method: 'POST',
    timeout: 20_000,
    data: prepared,
    result: prepared,
    run: (signal: AbortSignal) =>
      prepareMobileAuth({ ...prepare, provider: 'apple' }, signal),
  },
  {
    name: 'mobile completion',
    path: '/auth/mobile/complete',
    method: 'POST',
    timeout: 20_000,
    data: { redirect: '/posts/p' },
    result: { redirect: '/posts/p' },
    run: (signal: AbortSignal) => completeMobileAuth(complete, signal),
  },
  {
    name: 'Apple revocation',
    path: '/auth/mobile/apple/session/revoke',
    method: 'POST',
    timeout: 20_000,
    data: { revoked: true },
    result: { revoked: true },
    run: (signal: AbortSignal) =>
      revokeAppleSession({ identifier: 'apple-user' }, signal),
  },
  {
    name: 'email delivery',
    path: '/auth/email',
    method: 'POST',
    timeout: 90_000,
    data: challenge,
    result: challenge,
    run: (signal: AbortSignal) => sendEmailCode({ email: challenge.email }, signal),
  },
  {
    name: 'email verification',
    path: '/auth/email/code/verify',
    method: 'POST',
    timeout: 15_000,
    data: { redirect: '/posts/p' },
    result: { redirect: '/posts/p' },
    run: (signal: AbortSignal) => verifyEmailCode(verify, signal),
  },
  {
    name: 'web Google OAuth',
    path: '/auth/google?finalRedirect=%2Fposts%2Fp',
    method: 'GET',
    timeout: 15_000,
    data: { redirect: 'https://accounts.google.com/o/oauth2/v2/auth?state=test' },
    result: 'https://accounts.google.com/o/oauth2/v2/auth?state=test',
    run: (signal: AbortSignal) => startOAuth('google', '/posts/p', signal),
  },
  {
    name: 'registration handle check',
    path: '/auth/register/check-handle?handle=boutlet',
    method: 'GET',
    timeout: 15_000,
    data: { available: true },
    result: null,
    run: (signal: AbortSignal) => checkHandle('boutlet', signal),
  },
  {
    name: 'registration',
    path: '/auth/register',
    method: 'POST',
    timeout: 15_000,
    data: { redirect: '/posts/p' },
    result: { redirect: '/posts/p' },
    run: (signal: AbortSignal) =>
      registerAccount({ name: 'Boutlet', handle: 'boutlet' }, signal),
  },
];

test('all cookie-bearing authentication endpoints work on old Android WebViews', async (t) => {
  oldWebView(t);
  let active: (typeof requests)[number];
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (path: string, options: RequestInit) => {
      assert.equal(path, active.path);
      assert.equal(options.method, active.method);
      assert.equal(options.credentials, 'include');
      assert.equal(options.cache, 'no-store');
      assert.equal(options.signal!.aborted, false);
      assert.equal(new Headers(options.headers).get('Accept'), 'application/json');
      return json(active.data);
    },
  );
  for (const request of requests) {
    active = request;
    assert.deepEqual(
      await request.run(new AbortController().signal),
      request.result,
      request.name,
    );
  }
  assert.equal(fetch.mock.callCount(), requests.length);
});

test('logout still reaches the credentialed DELETE endpoint without AbortSignal.timeout', async (t) => {
  oldWebView(t);
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (path: string, options: RequestInit) => {
      assert.equal(path, '/auth/me');
      assert.equal(options.method, 'DELETE');
      assert.equal(options.credentials, 'include');
      assert.equal(options.redirect, 'error');
      return json({ ok: true });
    },
  );
  await logout();
  assert.equal(fetch.mock.callCount(), 1);
});

test('logout cannot accept late success after its deadline on old WebViews', async (t) => {
  oldWebView(t, true);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    t.mock.timers.tick(15_000);
    return json({ ok: true });
  });
  await assert.rejects(logout(), /AUTH_REQUEST_TIMEOUT/);
  assert.equal(fetch.mock.callCount(), 1);
});

test('pre-cancelled authentication never starts an HTTP request on old WebViews', async (t) => {
  oldWebView(t);
  const caller = new AbortController();
  const reason = new DOMException('Login dialog closed', 'AbortError');
  caller.abort(reason);
  const fetch = t.mock.method(globalThis, 'fetch', async () => json(prepared));
  for (const request of requests) {
    await assert.rejects(
      request.run(caller.signal),
      (error) => error === reason,
      request.name,
    );
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('caller cancellation invalidates late successful HTTP responses without retrying', async (t) => {
  oldWebView(t);
  let active: (typeof requests)[number];
  let caller: AbortController;
  const reason = new DOMException('Login dialog closed', 'AbortError');
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    caller.abort(reason);
    return json(active.data);
  });
  for (const request of requests) {
    active = request;
    caller = new AbortController();
    await assert.rejects(
      request.run(caller.signal),
      (error) => error === reason,
      request.name,
    );
  }
  assert.equal(fetch.mock.callCount(), requests.length);
});

for (const request of requests) {
  test(`${request.name} rejects a late valid 200 on WebViews without abort reasons`, async (t) => {
    oldWebView(t, true);
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async (_path: string, options: RequestInit) => {
        t.mock.timers.tick(request.timeout);
        assert.equal(options.signal!.aborted, true);
        return json(request.data);
      },
    );
    const pending = request.run(new AbortController().signal);
    if (request.name === 'registration handle check') {
      assert.equal(await pending, ValidityStatus.UNKNOWN_ERROR);
    } else if (request.name === 'registration') {
      await assert.rejects(
        pending,
        (error: unknown) => error instanceof RegisterError && error.code === 'invalid',
      );
    } else {
      await assert.rejects(
        pending,
        (error: unknown) =>
          error instanceof AuthError && error.code === 'AUTH_REQUEST_TIMEOUT',
      );
    }
    assert.equal(fetch.mock.callCount(), 1);
  });
}

test('mobile response-body timeout preserves the deadline after successful headers', async (t) => {
  oldWebView(t, true);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    const response = json(prepared);
    t.mock.method(response, 'text', async () => {
      t.mock.timers.tick(20_000);
      return JSON.stringify(prepared);
    });
    return response;
  });
  await assert.rejects(
    prepareMobileAuth(prepare, new AbortController().signal),
    /AUTH_REQUEST_TIMEOUT/,
  );
  assert.equal(fetch.mock.callCount(), 1);
});

test('late timeout results cannot override login UI cancellation', async (t) => {
  oldWebView(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const caller = new AbortController();
  const reason = new DOMException('Login dialog closed', 'AbortError');
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    t.mock.timers.tick(20_000);
    caller.abort(reason);
    return json(prepared);
  });
  await assert.rejects(
    prepareMobileAuth(prepare, caller.signal),
    (error) => error === reason,
  );
  assert.equal(fetch.mock.callCount(), 1);
});

test('old-WebView cancellation has AbortError semantics without a reason property', async (t) => {
  oldWebView(t, true);
  const caller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    caller.abort();
    return json(prepared);
  });
  await assert.rejects(
    prepareMobileAuth(prepare, caller.signal),
    (error: unknown) => error instanceof Error && error.name === 'AbortError',
  );
  assert.equal(fetch.mock.callCount(), 1);
});

test('Google native login starts and completes without AbortSignal.throwIfAborted', async (t) => {
  oldWebView(t);
  const sent: object[] = [];
  const controller = new NativeAuthController({
    api: mobileAuthApi,
    send: (message) => {
      sent.push(message);
      return true;
    },
    origin: () => 'https://www.boutlet.io',
    uuid: () => 'legacy-webview',
    errorText: () => 'AUTH_REQUEST_FAILED',
    onCompleted: () => {},
  });
  t.after(() => controller.dispose());
  controller.activate(true, true);
  const pending = controller.startGoogle('/posts/p', new AbortController().signal);
  assert.deepEqual(sent.at(-1), {
    type: 'boutlet:auth:start',
    requestId: 'login-legacy-webview',
    provider: 'google',
    returnPath: '/posts/p',
  });
  controller.receiveResult({ requestId: 'login-legacy-webview', status: 'completed' });
  await pending;
  assert.equal(controller.getSnapshot().busy, false);
});
