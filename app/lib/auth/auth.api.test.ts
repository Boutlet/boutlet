import assert from 'node:assert/strict';
import { afterEach, mock, test, type TestContext } from 'node:test';

import {
  AuthError,
  authReturnPath,
  logout,
  sendEmailCode,
  startOAuth,
  verifyEmailCode,
} from './auth.api';

afterEach(() => mock.restoreAll());
const response = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
const challenge = {
  ok: true,
  mode: 'code',
  email: 'user@example.invalid',
  requestId: 'a'.repeat(43),
  expiresIn: 180,
  resendAfter: 60,
};

test('web email requests use the code contract and include session cookies without caching', async () => {
  mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
    assert.equal(path, '/auth/email');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'include');
    assert.equal(options.cache, 'no-store');
    assert.deepEqual(JSON.parse(String(options.body)), {
      email: 'user@example.invalid',
      client: 'web',
      lang: 'ko',
      finalRedirect: '/posts/post-1',
    });
    return response(challenge);
  });
  assert.deepEqual(
    await sendEmailCode({
      email: ' User@Example.Invalid ',
      lang: 'ko',
      finalRedirect: '/posts/post-1',
    }),
    challenge,
  );
});
test('a legacy link response cannot advance to the OTP step', async () => {
  mock.method(globalThis, 'fetch', async () => response({ ok: true }));
  await assert.rejects(
    sendEmailCode({ email: challenge.email }),
    /AUTH_INVALID_RESPONSE/,
  );
});
test('an empty 200 email response cannot fabricate an OTP challenge or trigger another request', async () => {
  const fetch = mock.method(
    globalThis,
    'fetch',
    async (path: string, options: RequestInit) => {
      assert.equal(path, '/auth/email');
      assert.equal(options.method, 'POST');
      return new Response('', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  );
  await assert.rejects(
    sendEmailCode({ email: challenge.email }),
    (error: unknown) =>
      error instanceof AuthError && error.code === 'AUTH_INVALID_RESPONSE',
  );
  assert.equal(fetch.mock.callCount(), 1);
});
test('verification keeps leading zeroes and sends the challenge to the web verification endpoint', async () => {
  mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
    assert.equal(path, '/auth/email/code/verify');
    assert.deepEqual(JSON.parse(String(options.body)), {
      email: challenge.email,
      requestId: challenge.requestId,
      code: '000007',
    });
    return response({ redirect: '/posts/post-1' });
  });
  assert.deepEqual(
    await verifyEmailCode({
      email: challenge.email,
      requestId: challenge.requestId,
      code: '000007',
    }),
    {
      redirect: '/posts/post-1',
    },
  );
});
test('incomplete codes are rejected before requesting authentication', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => {
    throw new Error('unexpected network');
  });
  await assert.rejects(
    verifyEmailCode({
      email: challenge.email,
      requestId: challenge.requestId,
      code: '12345',
    }),
    /EMAIL_CODE_INVALID/,
  );
  assert.equal(fetch.mock.callCount(), 0);
});
test('server cooldown and expired/locked errors remain actionable without forwarding internal errors', async () => {
  mock.method(globalThis, 'fetch', async () =>
    response({ error: { message: 'internal detail' } }, 429, { 'Retry-After': '47' }),
  );
  await assert.rejects(
    sendEmailCode({ email: challenge.email }),
    (error: unknown) =>
      error instanceof AuthError &&
      error.code === 'EMAIL_CODE_RATE_LIMITED' &&
      error.retryAfter === 47,
  );
  mock.restoreAll();
  for (const code of ['EMAIL_CODE_INVALID', 'EMAIL_CODE_EXPIRED', 'EMAIL_CODE_LOCKED']) {
    mock.method(globalThis, 'fetch', async () =>
      response({ error: { message: code } }, 401),
    );
    await assert.rejects(
      verifyEmailCode({
        email: challenge.email,
        requestId: challenge.requestId,
        code: '123456',
      }),
      new RegExp(code),
    );
    mock.restoreAll();
  }
});
test('aborted responses cannot advance authentication state', async () => {
  const controller = new AbortController();
  mock.method(globalThis, 'fetch', async () => {
    controller.abort();
    return response(challenge);
  });
  await assert.rejects(
    sendEmailCode({ email: challenge.email }, controller.signal),
    /abort/i,
  );
});
test('verified users keep their application path, while new users enter registration', () => {
  const origin = 'https://www.boutlet.io';
  assert.equal(
    authReturnPath('/posts/post-1?comment=1#comments', origin),
    '/posts/post-1?comment=1#comments',
  );
  assert.equal(authReturnPath('/register', origin), '/register');
  for (const path of [
    '//evil.test',
    'https://evil.test/',
    'javascript:alert(1)',
    '/auth/email',
    '/api/posts',
    '/app/auth/email',
  ])
    assert.throws(() => authReturnPath(path, origin));
});
test('OAuth follows only the selected provider authorization host', async () => {
  mock.method(globalThis, 'fetch', async () =>
    response({ redirect: 'https://accounts.google.com/o/oauth2/v2/auth?state=test' }),
  );
  assert.match(
    await startOAuth('google', 'https://www.boutlet.io/posts/p'),
    /^https:\/\/accounts.google.com\//,
  );
  await assert.rejects(
    startOAuth('naver', 'https://www.boutlet.io/'),
    /AUTH_INVALID_RESPONSE/,
  );
});

test('logout deletes the credentialed server session and requests JSON without redirects', async () => {
  const fetch = mock.method(
    globalThis,
    'fetch',
    async (path: string, options: RequestInit) => {
      assert.equal(path, '/auth/me');
      assert.equal(options.method, 'DELETE');
      assert.equal(options.credentials, 'include');
      assert.equal(options.cache, 'no-store');
      assert.equal(options.redirect, 'error');
      assert.equal(new Headers(options.headers).get('Accept'), 'application/json');
      assert.equal(options.body, undefined);
      return response({ ok: true });
    },
  );
  await logout();
  assert.equal(fetch.mock.callCount(), 1);
});

test('logout failures and unexpected HTML cannot be treated as successful sign-out', async () => {
  const responses = [
    response({ error: { message: 'unavailable' } }, 500),
    response({ ok: false }),
    new Response('<html>Home</html>', { headers: { 'Content-Type': 'text/html' } }),
  ];
  mock.method(globalThis, 'fetch', async () => responses.shift());
  await assert.rejects(logout(), /AUTH_REQUEST_FAILED/);
  await assert.rejects(logout(), /AUTH_INVALID_RESPONSE/);
  await assert.rejects(logout(), /AUTH_INVALID_RESPONSE/);
});

test('logout exposes network failure so the confirmation can remain open for retry', async () => {
  mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Network failure');
  });
  await assert.rejects(logout(), /AUTH_REQUEST_FAILED/);
});

/** A deterministic clock and aborting transport keep these tests fully offline. */
function mockDeadlines(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const deadlines: number[] = [];
  const schedule = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (...args: Parameters<typeof setTimeout>) => {
    deadlines.push(args[1]);
    return schedule(...args);
  });
  return deadlines;
}

const isRequestTimeout = (error: unknown) =>
  error instanceof AuthError && error.code === 'AUTH_REQUEST_TIMEOUT';

test('only email delivery receives a 90-second deadline; verification, OAuth and logout retain 15 seconds', async (t) => {
  const deadlines = mockDeadlines(t);
  t.mock.method(globalThis, 'fetch', async (path: string, options: RequestInit) => {
    if (path === '/auth/email') return response(challenge);
    if (path === '/auth/email/code/verify') return response({ redirect: '/posts/post' });
    if (options.method === 'DELETE') return response({ ok: true });
    return response({
      redirect: 'https://accounts.google.com/o/oauth2/v2/auth?state=test',
    });
  });
  await sendEmailCode({ email: challenge.email });
  await verifyEmailCode({
    email: challenge.email,
    requestId: challenge.requestId,
    code: '000007',
  });
  await startOAuth('google', '/posts/post');
  await logout();
  assert.deepEqual(deadlines, [90_000, 15_000, 15_000, 15_000]);
});

test('email delivery taking longer than 15 seconds still accepts a valid 200 challenge before its 90-second deadline', async (t) => {
  const deadlines = mockDeadlines(t);
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((resolve) => {
        setTimeout(() => resolve(response(challenge)), 16_000);
      }),
  );
  const pending = sendEmailCode({ email: challenge.email });
  t.mock.timers.tick(16_000);
  assert.deepEqual(await pending, challenge);
  assert.equal(deadlines[0], 90_000);
  assert.equal((fetch.mock.calls[0].arguments[1] as RequestInit).signal?.aborted, false);
  assert.equal(fetch.mock.callCount(), 1);
});

test('an email deadline aborts the pending request and exposes a timeout without automatically resending', async (t) => {
  mockDeadlines(t);
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    (_path: string, options: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        options.signal!.addEventListener('abort', () => reject(options.signal!.reason), {
          once: true,
        });
      }),
  );
  const rejected = assert.rejects(
    sendEmailCode({ email: challenge.email }),
    isRequestTimeout,
  );
  t.mock.timers.tick(90_000);
  await rejected;
  assert.equal(fetch.mock.callCount(), 1);
});

test('receiving 200 headers does not hide a deadline while reading the response body', async (t) => {
  mockDeadlines(t);
  let status: number | undefined;
  let readingBody = false;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_path: string, options: RequestInit) => {
      const received = response(challenge);
      status = received.status;
      t.mock.method(
        received,
        'text',
        () =>
          new Promise<string>((_resolve, reject) => {
            readingBody = true;
            options.signal!.addEventListener(
              'abort',
              () => reject(options.signal!.reason),
              { once: true },
            );
          }),
      );
      return received;
    },
  );
  const rejected = assert.rejects(
    sendEmailCode({ email: challenge.email }),
    isRequestTimeout,
  );
  // Allow safeFetch to enter response.text() before advancing the fake deadline.
  await Promise.resolve();
  assert.equal(readingBody, true);
  assert.equal(status, 200);
  t.mock.timers.tick(90_000);
  await rejected;
  assert.equal(fetch.mock.callCount(), 1);
});

test('a late valid 200 response cannot advance authentication after the email deadline', async (t) => {
  mockDeadlines(t);
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    t.mock.timers.tick(90_000);
    return response(challenge);
  });
  await assert.rejects(sendEmailCode({ email: challenge.email }), isRequestTimeout);
  assert.equal(fetch.mock.callCount(), 1);
});

test('caller cancellation takes priority over a deadline and invalidates a late 200 challenge', async (t) => {
  mockDeadlines(t);
  const controller = new AbortController();
  const cancelled = new DOMException('Login modal closed', 'AbortError');
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    controller.abort(cancelled);
    t.mock.timers.tick(90_000);
    return response(challenge);
  });
  await assert.rejects(
    sendEmailCode({ email: challenge.email }, controller.signal),
    (error) => error === cancelled,
  );
  assert.equal(fetch.mock.callCount(), 1);
});

test('a cancelled caller never begins another email delivery request', async (t) => {
  const controller = new AbortController();
  const cancelled = new DOMException('Login modal closed', 'AbortError');
  controller.abort(cancelled);
  const fetch = t.mock.method(globalThis, 'fetch', async () => response(challenge));
  await assert.rejects(
    sendEmailCode({ email: challenge.email }, controller.signal),
    (error) => error === cancelled,
  );
  assert.equal(fetch.mock.callCount(), 0);
});
