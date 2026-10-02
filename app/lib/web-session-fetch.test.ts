import assert from 'node:assert/strict';
import test from 'node:test';

import { deletePost, findPost } from './api/posts/post.api';
import { postsList } from './api/posts/posts-list.api';
import { usersList } from './api/users/users-list.api';
import { webSessionGet } from './web-session-fetch';

const required = () =>
  Response.json(
    { error: { code: 'WEB_SESSION_REQUIRED', message: 'A web session is required.' } },
    { status: 401 },
  );
const renewed = () => new Response(null, { status: 204 });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test('protected GET preserves its result, headers, credentials and signal', async (t) => {
  const signal = new AbortController().signal;
  const data = { items: [{ id: 'post' }], cursor: 'opaque+/=' };
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (..._args: Parameters<typeof globalThis.fetch>) => Response.json(data),
  );
  const result = await webSessionGet<typeof data>('/api/posts?cursor=opaque', {
    signal,
    cache: 'no-store',
    headers: { 'X-Boutlet-List-Scope': 'viewer' },
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, data);
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, '/api/posts?cursor=opaque');
  assert.equal(options?.method, 'GET');
  assert.equal(options?.body, undefined);
  assert.equal(options?.credentials, 'include');
  assert.equal(options?.cache, 'no-store');
  assert.equal(options?.signal, signal);
  assert.equal(new Headers(options?.headers).get('X-Boutlet-List-Scope'), 'viewer');
});

test('renews only the exact web-session error, then retries the same GET once', async (t) => {
  const signal = new AbortController().signal;
  const responses = [required(), renewed(), Response.json({ post: { id: 'post' } })];
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (..._args: Parameters<typeof globalThis.fetch>) => responses.shift()!,
  );
  const result = await webSessionGet('/api/posts/post', {
    signal,
    headers: { 'X-Boutlet-Comment-Viewer': 'anonymous' },
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, { post: { id: 'post' } });
  assert.deepEqual(
    fetch.mock.calls.map((call) => call.arguments[0]),
    ['/api/posts/post', '/web/session', '/api/posts/post'],
  );
  const renewal = fetch.mock.calls[1].arguments[1];
  assert.equal(renewal?.method, 'POST');
  assert.equal(renewal?.credentials, 'include');
  assert.equal(renewal?.cache, 'no-store');
  assert.equal(renewal?.body, undefined);
  assert.notEqual(renewal?.signal, signal);
  assert.equal(renewal?.signal?.aborted, false);
  assert.deepEqual(fetch.mock.calls[2].arguments[1], fetch.mock.calls[0].arguments[1]);
});

test('does not recover login/key errors, 429, other statuses or malformed error bodies', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  for (const [status, data] of [
    [401, { error: { code: 'AUTH_REQUIRED' } }],
    [401, { error: { code: 'INVALID_API_KEY' } }],
    [401, { error: { message: 'WEB_SESSION_REQUIRED' } }],
    [401, { error: 'WEB_SESSION_REQUIRED' }],
    [401, { code: 'WEB_SESSION_REQUIRED' }],
    [401, null],
    [403, { error: { code: 'WEB_SESSION_REQUIRED' } }],
    [429, { error: { code: 'WEB_SESSION_REQUIRED' } }],
    [500, { error: { code: 'WEB_SESSION_REQUIRED' } }],
  ] as const) {
    fetch.mock.mockImplementation(async () => Response.json(data, { status }));
    const before = fetch.mock.callCount();
    const result = await webSessionGet('/api/users?keyword=user');
    assert.equal(result.ok, false);
    assert.equal(result.status, status);
    assert.deepEqual(result.data, data);
    assert.equal(fetch.mock.callCount(), before + 1);
  }
});

test('network failure does not issue a renewal', async (t) => {
  const cause = new TypeError('Network unavailable');
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw cause;
  });
  assert.deepEqual(await webSessionGet('/api/posts'), { ok: false, cause });
  assert.equal(fetch.mock.callCount(), 1);
});

test('a retry that still requires a web session cannot trigger another renewal', async (t) => {
  const responses = [required(), renewed(), required()];
  const fetch = t.mock.method(globalThis, 'fetch', async () => responses.shift()!);
  const result = await webSessionGet('/api/posts');
  assert.equal(result.ok, false);
  assert.equal(result.status, 401);
  assert.equal(fetch.mock.callCount(), 3);
});

test('renewal HTTP or network failure is returned without retrying the original GET', async (t) => {
  const failure = { error: { message: 'Too many session renewals.' } };
  const responses = [required(), Response.json(failure, { status: 429 })];
  const fetch = t.mock.method(globalThis, 'fetch', async () => responses.shift()!);
  const result = await webSessionGet('/api/users?keyword=user');
  assert.equal(result.ok, false);
  assert.equal(result.status, 429);
  assert.deepEqual(result.data, failure);
  assert.equal(fetch.mock.callCount(), 2);

  const cause = new TypeError('Renewal network failure');
  let attempts = 0;
  fetch.mock.mockImplementation(async () => {
    if (++attempts === 1) return required();
    throw cause;
  });
  assert.deepEqual(await webSessionGet('/api/posts'), { ok: false, cause });
  assert.equal(attempts, 2);
});

test('concurrent failures share one renewal and each GET is retried once', async (t) => {
  const renewalResponse = deferred<Response>();
  const renewalStarted = deferred<void>();
  const counts = new Map<string, number>();
  const fetch = t.mock.method(globalThis, 'fetch', async (url: string) => {
    counts.set(url, (counts.get(url) ?? 0) + 1);
    if (url === '/web/session') {
      renewalStarted.resolve();
      return renewalResponse.promise;
    }
    return counts.get(url) === 1 ? required() : Response.json({ path: url });
  });
  const paths = ['/api/posts', '/api/posts/post', '/api/users?keyword=user'];
  const pending = paths.map((path) => webSessionGet(path));
  await renewalStarted.promise;
  renewalResponse.resolve(renewed());
  const results = await Promise.all(pending);
  assert.equal(counts.get('/web/session'), 1);
  for (const [index, path] of paths.entries()) {
    assert.equal(counts.get(path), 2);
    assert.deepEqual(results[index].data, { path });
  }
  assert.equal(fetch.mock.callCount(), 7);
});

test('a late first-response 401 reuses a completed renewal instead of renewing again', async (t) => {
  const lateResponse = deferred<Response>();
  const counts = new Map<string, number>();
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    counts.set(url, (counts.get(url) ?? 0) + 1);
    if (url === '/web/session') return renewed();
    if (counts.get(url) === 1)
      return url === '/api/posts/late' ? lateResponse.promise : required();
    return Response.json({ post: { id: url } });
  });
  const late = webSessionGet('/api/posts/late');
  const first = await webSessionGet('/api/posts/first');
  assert.equal(first.ok, true);
  lateResponse.resolve(required());
  assert.equal((await late).ok, true);
  assert.equal(counts.get('/web/session'), 1);
  assert.equal(counts.get('/api/posts/late'), 2);
});

test('already cancelled requests never fetch or renew', async (t) => {
  const signal = AbortSignal.abort();
  const fetch = t.mock.method(globalThis, 'fetch', async () => required());
  assert.deepEqual(await webSessionGet('/api/posts', { signal }), {
    ok: false,
    cause: signal.reason,
  });
  assert.equal(fetch.mock.callCount(), 0);
});

test('cancelled callers stop waiting promptly without aborting another caller renewal', async (t) => {
  const renewalResponse = deferred<Response>();
  const renewalStarted = deferred<void>();
  const controller = new AbortController();
  const counts = new Map<string, number>();
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, options?: RequestInit) => {
      counts.set(url, (counts.get(url) ?? 0) + 1);
      if (url === '/web/session') {
        assert.notEqual(options?.signal, controller.signal);
        assert.equal(options?.signal?.aborted, false);
        renewalStarted.resolve();
        return renewalResponse.promise;
      }
      return counts.get(url) === 1 ? required() : Response.json({ ok: true });
    },
  );
  const cancelledRequest = webSessionGet('/api/users?keyword=user', {
    signal: controller.signal,
  });
  const otherRequest = webSessionGet('/api/posts');
  await renewalStarted.promise;
  controller.abort();
  assert.deepEqual(await cancelledRequest, {
    ok: false,
    cause: controller.signal.reason,
  });
  assert.equal(counts.get('/api/users?keyword=user'), 1);
  renewalResponse.resolve(renewed());
  assert.equal((await otherRequest).ok, true);
  assert.equal(counts.get('/api/posts'), 2);
  assert.equal(counts.get('/web/session'), 1);
  assert.equal(fetch.mock.callCount(), 4);
});

test('a caller cancelled before the first response cannot start renewal', async (t) => {
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    controller.abort();
    return required();
  });
  assert.deepEqual(await webSessionGet('/api/posts', { signal: controller.signal }), {
    ok: false,
    cause: controller.signal.reason,
  });
  assert.equal(fetch.mock.callCount(), 1);
});

test('a hung renewal times out for all waiting callers without retrying their GETs', async (t) => {
  const controller = new AbortController();
  const started = deferred<void>();
  const timeout = t.mock.method(AbortSignal, 'timeout', () => controller.signal);
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, options?: RequestInit) => {
      if (url !== '/web/session') return required();
      started.resolve();
      return new Promise<Response>((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), {
          once: true,
        });
      });
    },
  );
  const requests = [
    webSessionGet('/api/posts'),
    webSessionGet('/api/users?keyword=user'),
  ];
  await started.promise;
  const cause = new DOMException('Renewal timed out.', 'TimeoutError');
  controller.abort(cause);
  for (const result of await Promise.all(requests))
    assert.deepEqual(result, { ok: false, cause });
  assert.equal(timeout.mock.callCount(), 1);
  assert.equal(timeout.mock.calls[0].arguments[0], 12_000);
  assert.equal(fetch.mock.callCount(), 3);
});

test('a retry retains the caller signal and cannot accept a response after cancellation', async (t) => {
  const controller = new AbortController();
  let gets = 0;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, options?: RequestInit) => {
      if (url === '/web/session') return renewed();
      assert.equal(options?.signal, controller.signal);
      if (++gets === 1) return required();
      controller.abort();
      return Response.json({ items: [] });
    },
  );
  assert.deepEqual(await webSessionGet('/api/posts', { signal: controller.signal }), {
    ok: false,
    cause: controller.signal.reason,
  });
  assert.equal(gets, 2);
  assert.equal(fetch.mock.callCount(), 3);
});

test('all public lookup wrappers recover without changing their response contracts', async (t) => {
  const payload = { cursor: null, items: [], post: { id: 'post' } };
  const counts = new Map<string, number>();
  const fetch = t.mock.method(globalThis, 'fetch', async (url: string) => {
    counts.set(url, (counts.get(url) ?? 0) + 1);
    if (url === '/web/session') return renewed();
    return counts.get(url) === 1 ? required() : Response.json(payload);
  });
  for (const request of [
    () => postsList({ limit: 20, orderBy: 'desc' }),
    () => findPost('post'),
    () => usersList({ keyword: 'user', limit: 8 }),
  ]) {
    const result = await request();
    assert.equal(result.ok, true);
    assert.deepEqual(result.data, payload);
  }
  assert.equal(counts.get('/web/session'), 3);
  assert.equal(fetch.mock.callCount(), 9);
});

test('post mutations do not recover or replay even for the web-session code', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (..._args: Parameters<typeof globalThis.fetch>) => required(),
  );
  const result = await deletePost('post');
  assert.equal(result.ok, false);
  assert.equal(result.status, 401);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(fetch.mock.calls[0].arguments[1]?.method, 'DELETE');
});
