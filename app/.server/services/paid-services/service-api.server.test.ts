import assert from 'node:assert/strict';
import { test } from 'node:test';

import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';

import { serviceApi, serviceFeatures, serviceResource } from './service-api.server';

const context = (signedIn = true) =>
  ({
    get: () => ({
      getLanguage: () => 'ko',
      getUser: async () => (signedIn ? { id: 'user', role: 'USER' } : null),
    }),
  }) as any;
const args = (request: Request, path: string, signedIn = true) =>
  ({ request, context: context(signedIn), params: { '*': path } }) as any;
test('service feature flags default off and require explicit true', () => {
  assert.deepEqual(serviceFeatures({} as any), {
    catalog: false,
    editor: false,
    checkout: false,
    trial: false,
  });
  assert.equal(
    serviceFeatures({ PAID_SERVICES_CHECKOUT_ENABLED: '1' } as any).checkout,
    false,
  );
});

test('localized service reads use the explicit UI language and fall back to the preference', async (t) => {
  const env = {
    BOUTLET_PUBLIC_API_ORIGIN: 'https://api.boutlet.io',
    PAID_SERVICES_CATALOG_ENABLED: 'true',
  };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  const requests: Array<[string, string | null, string | null]> = [];
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(String(input));
    requests.push([
      url.pathname,
      url.searchParams.get('locale'),
      new Headers(init?.headers).get('Accept-Language'),
    ]);
    return Response.json({});
  });
  for (const [path, language] of [
    ['services/report', 'en'],
    ['services', 'ja'],
    ['outlet/purchases', 'en'],
    ['service-runs', 'en-US'],
  ]) {
    const request = new Request(
      'https://www.boutlet.io/resources/paid-services/' + path,
      {
        headers: { [UI_LANGUAGE_HEADER]: language },
      },
    );
    assert.equal((await serviceResource(args(request, path))).status, 200);
  }
  assert.deepEqual(requests, [
    ['/api/services/report', 'en', 'en'],
    ['/api/services', 'ja', 'ja'],
    ['/api/outlet/purchases', 'en', 'en'],
    ['/api/service-runs', 'ko', 'ko'],
  ]);
});

test('purchase status refresh opts out of reading private input only on a service receipt', async (t) => {
  const previous = process.env.BOUTLET_PUBLIC_API_ORIGIN;
  process.env.BOUTLET_PUBLIC_API_ORIGIN = 'https://api.boutlet.io';
  t.after(() => {
    if (previous === undefined) delete process.env.BOUTLET_PUBLIC_API_ORIGIN;
    else process.env.BOUTLET_PUBLIC_API_ORIGIN = previous;
  });
  const urls: URL[] = [];
  t.mock.method(globalThis, 'fetch', async (input) => {
    urls.push(new URL(String(input)));
    return Response.json({ id: 'receipt' });
  });
  for (const path of ['outlet/purchases/services/id', 'outlet/purchases/sections/id']) {
    const request = new Request(
      `https://www.boutlet.io/resources/paid-services/${path}?includeRequest=false`,
    );
    assert.equal((await serviceResource(args(request, path))).status, 200);
  }
  assert.equal(urls[0].searchParams.get('includeRequest'), 'false');
  assert.equal(urls[1].searchParams.get('includeRequest'), null);
});

test('same-origin JSON mutation forwards only signed user session to trusted API', async () => {
  const originalFetch = globalThis.fetch;
  const env = { ...process.env };
  let calls = 0;
  try {
    process.env.NODE_ENV = 'production';
    process.env.PAID_SERVICES_PUBLIC_ORIGIN = 'https://www.boutlet.io';
    process.env.BOUTLET_PUBLIC_API_ORIGIN = 'https://api.boutlet.io';
    globalThis.fetch = async (input, init) => {
      calls++;
      assert.equal(String(input), 'https://api.boutlet.io/api/service-orders?locale=ko');
      const h = new Headers(init?.headers);
      assert.equal(h.get('Cookie'), 'user=signed-session');
      assert.equal(h.get('Authorization'), null);
      assert.equal(h.get('Origin'), 'https://www.boutlet.io');
      return Response.json({ id: 'order' });
    };
    const request = new Request(
      'https://www.boutlet.io/resources/paid-services/service-orders',
      {
        method: 'POST',
        headers: {
          Host: 'www.boutlet.io',
          Origin: 'https://www.boutlet.io',
          'Sec-Fetch-Site': 'same-origin',
          'Content-Type': 'application/json',
          Cookie: 'user=signed-session; private=do-not-forward',
          Authorization: 'Bearer do-not-forward',
        },
        body: JSON.stringify({ idempotencyKey: 'order-key' }),
      },
    );
    const response = await serviceResource(args(request, 'service-orders'));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.match(response.headers.get('X-Robots-Tag')!, /noindex/);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of Object.keys(process.env))
      if (!(key in env)) delete process.env[key];
    Object.assign(process.env, env);
  }
});
test('unauthenticated private reads and cross-origin mutations never call upstream', async () => {
  const originalFetch = globalThis.fetch;
  const originalOrigin = process.env.PAID_SERVICES_PUBLIC_ORIGIN;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new Error('Unexpected upstream');
  };
  process.env.PAID_SERVICES_PUBLIC_ORIGIN = 'https://www.boutlet.io';
  try {
    await assert.rejects(
      serviceResource(
        args(
          new Request(
            'https://www.boutlet.io/resources/paid-services/service-results/private',
          ),
          'service-results/private',
          false,
        ),
      ),
      (error: any) => error.status === 401,
    );
    await assert.rejects(
      serviceResource(
        args(
          new Request('https://www.boutlet.io/resources/paid-services/service-orders', {
            method: 'POST',
            headers: {
              Host: 'www.boutlet.io',
              Origin: 'https://evil.example',
              'Content-Type': 'application/json',
            },
            body: '{}',
          }),
          'service-orders',
        ),
      ),
      (error: any) => error.status === 403,
    );
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalOrigin === undefined) delete process.env.PAID_SERVICES_PUBLIC_ORIGIN;
    else process.env.PAID_SERVICES_PUBLIC_ORIGIN = originalOrigin;
  }
});

test('registration loaders use the route service ID and drafts remain private', async (t) => {
  const path = 'seller/service-registration-draft';
  const originalOrigin = process.env.BOUTLET_PUBLIC_API_ORIGIN;
  process.env.BOUTLET_PUBLIC_API_ORIGIN = 'https://api.boutlet.io';
  t.after(() => {
    if (originalOrigin === undefined) delete process.env.BOUTLET_PUBLIC_API_ORIGIN;
    else process.env.BOUTLET_PUBLIC_API_ORIGIN = originalOrigin;
  });
  const urls: URL[] = [];
  const upstream = t.mock.method(globalThis, 'fetch', async (input, init) => {
    urls.push(new URL(String(input)));
    assert.equal(new Headers(init?.headers).get('Cookie'), 'user=signed-session');
    return Response.json({ revision: 0, data: null, updatedAt: null });
  });
  const request = new Request(
    'https://www.boutlet.io/services/seller/new?serviceId=wrong',
    {
      headers: { Cookie: 'user=signed-session' },
    },
  );
  await assert.rejects(
    serviceResource(args(request, path, false)),
    (error: any) => error.status === 401,
  );
  assert.equal(upstream.mock.callCount(), 0);
  assert.equal(
    (await serviceApi(request, path, { registrationServiceId: '' })).headers.get(
      'Cache-Control',
    ),
    'private, no-store',
  );
  await serviceApi(request, path, { registrationServiceId: 'editing-service' });
  assert.deepEqual(
    urls.map((url) => url.searchParams.get('serviceId')),
    [null, 'editing-service'],
  );
});

test('registering a version loads the introduction for the saved base version', async (t) => {
  const path = 'seller/services/sample';
  const request = new Request(
    'https://www.boutlet.io/services/seller/sample/edit?versionId=other',
  );
  const versions: Array<string | null> = [];
  t.mock.method(globalThis, 'fetch', async (input) => {
    versions.push(new URL(String(input)).searchParams.get('versionId'));
    return Response.json({});
  });
  await serviceApi(request, path, { registrationVersionId: null });
  await serviceApi(request, path, { registrationVersionId: 'saved-base' });
  assert.deepEqual(versions, [null, 'saved-base']);
});

test('account direct checkout forwards only the signed session and protocol headers to the fixed API', async (t) => {
  const prev = process.env.BOUTLET_PUBLIC_API_ORIGIN;
  process.env.BOUTLET_PUBLIC_API_ORIGIN = 'https://api.boutlet.io';
  t.after(() => {
    if (prev == null) delete process.env.BOUTLET_PUBLIC_API_ORIGIN;
    else process.env.BOUTLET_PUBLIC_API_ORIGIN = prev;
  });
  const path = 'x402/services/s/runs';
  const headers = {
    'Content-Type': 'application/json',
    Origin: 'https://www.boutlet.io',
    Cookie: 'user=buyer; private=extra',
    'Idempotency-Key': 'same-request',
    'Payment-Signature': 'c2ln',
    Authorization: 'Bearer outside',
  };
  const upstream = t.mock.method(
    globalThis,
    'fetch',
    async (url: URL, init: RequestInit) => {
      assert.equal(String(url), 'https://api.boutlet.io/api/' + path);
      const h = new Headers(init.headers);
      assert.equal(h.get('Cookie'), 'user=buyer');
      assert.equal(h.get('Authorization'), null);
      assert.equal(h.get('Payment-Signature'), 'c2ln');
      assert.equal(h.get('Idempotency-Key'), 'same-request');
      return Response.json(
        { requestId: 'req' },
        {
          status: 202,
          headers: {
            'Payment-Response': 'b2s=',
            'Retry-After': '3',
            Location: '/api/x402/service-requests/req',
          },
        },
      );
    },
  );
  const request = new Request(
    'https://www.boutlet.io/resources/paid-services/' + path + '?q=extra',
    { method: 'POST', headers, body: '{}' },
  );
  const result = await serviceApi(request, path, {
    method: 'POST',
    locale: 'ko',
    body: {},
  });
  assert.equal(result.status, 202);
  assert.equal(result.headers.get('Payment-Response'), 'b2s=');
  assert.equal(result.headers.get('Retry-After'), '3');
  assert.equal(
    result.headers.get('Location'),
    '/resources/paid-services/x402/service-requests/req',
  );
  assert.equal(result.headers.get('Cache-Control'), 'private, no-store');
  await assert.rejects(
    serviceResource(args(request, path, false)),
    (e: unknown) => e instanceof Response && e.status === 401,
  );
  assert.equal(upstream.mock.callCount(), 1);
});

test('seller introduction preview checks the session and UTF-8 body size before forwarding', async (t) => {
  const path = 'seller/service-introduction-preview';
  const origin = 'https://www.boutlet.io';
  const request = (text: string) =>
    new Request(origin + '/resources/paid-services/' + path, {
      method: 'POST',
      headers: {
        Origin: origin,
        Host: 'www.boutlet.io',
        Cookie: 'user=seller',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sourceLocale: 'ko',
        introduction: [{ type: 'paragraph', content: text }],
      }),
    });
  const upstream = t.mock.method(globalThis, 'fetch', async (input, init) => {
    assert.equal(new URL(String(input)).pathname, '/api/' + path);
    assert.equal(new Headers(init?.headers).get('Cookie'), 'user=seller');
    return Response.json({ introduction: null });
  });
  await assert.rejects(
    serviceResource(args(request('예시'), path, false)),
    (error: unknown) => error instanceof Response && error.status === 401,
  );
  await assert.rejects(
    serviceResource(args(request('한'.repeat(90_000)), path)),
    (error: unknown) => error instanceof Response && error.status === 413,
  );
  assert.equal(upstream.mock.callCount(), 0);
  const preview = await serviceResource(args(request('한'.repeat(30_000)), path));
  assert.equal(preview.status, 200);
  assert.equal(preview.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(upstream.mock.callCount(), 1);
});

test('only an explicit service card request forwards the lightweight view', async (t) => {
  const views: Array<string | null> = [];
  t.mock.method(globalThis, 'fetch', async (input) => {
    views.push(new URL(String(input)).searchParams.get('view'));
    return Response.json({});
  });
  for (const [path, query] of [
    ['services/sample', '?view=card'],
    ['services/sample', ''],
    ['services/sample', '?view=seller'],
    ['services', '?view=card'],
  ]) {
    await serviceApi(new Request('https://www.boutlet.io/example' + query), path);
  }
  assert.deepEqual(views, ['card', null, null, null]);
});

test('workspace subscriptions forward signed-in owner cookies and stream invalidations without caching', async (t) => {
  const path = 'service-workspaces/run-id/events';
  const request = new Request('https://www.boutlet.io/resources/paid-services/' + path, {
    headers: { Cookie: 'user=signed-session; private=unrelated', 'Last-Event-ID': '12' },
  });
  const upstream = t.mock.method(globalThis, 'fetch', async (input, init) => {
    const headers = new Headers(init?.headers);
    assert.equal(new URL(String(input)).pathname, '/api/' + path);
    assert.equal(headers.get('Accept'), 'text/event-stream');
    assert.equal(headers.get('Cookie'), 'user=signed-session');
    assert.equal(headers.get('Last-Event-ID'), '12');
    return new Response('data: {"changed":true}\n\n', {
      headers: { 'Content-Type': 'text/event-stream' },
    });
  });
  await assert.rejects(
    serviceResource(args(request, path, false)),
    (e: unknown) => e instanceof Response && e.status === 401,
  );
  assert.equal(upstream.mock.callCount(), 0);
  const response = await serviceResource(args(request, path));
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(response.headers.get('X-Accel-Buffering'), 'no');
  assert.equal(response.headers.get('Content-Type'), 'text/event-stream');
  assert.match(await response.text(), /"changed":true/);
  assert.equal(upstream.mock.callCount(), 1);
});
