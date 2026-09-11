/// <reference types="node" />
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import {
  createStaticHandler,
  type RouteObject,
  RouterContextProvider,
} from 'react-router';

import { Currency, Language } from '~/common/config';
import type { UserSessionData } from '~/common/types/data.types';
import { Theme } from '~/hooks/use-theme';

import { currencyAction } from '../controllers/settings/currency.controller';
import { languageAction } from '../controllers/settings/language.controller';
import { themeAction } from '../controllers/settings/theme.controller';
import { createRequestCookies } from '../services/cookies/cookie.service';
import { signCookie } from '../services/cookies/utils/cookie-utils';
import { createLocaleLoader } from './locale-loader';
import {
  createRequestContext,
  createRequestMiddleware,
  getRequestContext,
} from './request-context';

const secret = 'request-context-test-secret';
const cookieOptions = { getSecret: () => secret, isSecure: () => true };
const signed = (name: string, value: string) => `${name}=${signCookie(value, secret)}`;
const makeUser = (id: string) => ({ id, displayName: id }) as UserSessionData;
const makeRequest = (headers: HeadersInit = {}) =>
  new Request('https://boutlet.test/ko/page', { headers });

function dependencies() {
  return {
    readSession: mock.fn(async (key: string) => ({ id: key })),
    readUser: mock.fn(async (id: string) => makeUser(id)),
    loadLocale: createLocaleLoader({
      '../locales/en/common/index.ts': async () => ({ greeting: 'hello' }),
      '../locales/ko/common/index.ts': async () => ({ greeting: '안녕' }),
      '../locales/en/error/index.ts': async () => ({ error: 'invalid' }),
      '../locales/ko/error/index.ts': async () => ({ error: '잘못됨' }),
    }),
    createCookies: (request: Request) => createRequestCookies(request, cookieOptions),
  };
}

async function documentResponse(routes: RouteObject[], request: Request) {
  const handler = createStaticHandler(routes);
  const response = await handler.query(request, {
    generateMiddlewareResponse: async (query) => {
      const result = await query(request);
      if (result instanceof Response) return result;
      assert.equal(result.errors, null);
      return Response.json(result.loaderData);
    },
  });
  assert.ok(response instanceof Response);
  return response;
}

test('parallel root/child loaders share one session and user lookup through middleware', async () => {
  const deps = dependencies();
  const middleware = createRequestMiddleware(deps);
  const request = makeRequest({ Cookie: signed('user', 'alice') });
  const response = await documentResponse(
    [
      {
        id: 'root',
        path: '/',
        middleware: [middleware],
        loader: ({ context }) => getRequestContext(context).getUser(),
        children: [
          {
            id: 'page',
            path: ':langOrSlug/page',
            loader: async ({ context }) => {
              const ctx = getRequestContext(context);
              const first = ctx.getUser();
              assert.equal(first, ctx.getUser());
              return { user: await first, language: ctx.getLanguage() };
            },
          },
        ],
      },
    ],
    request,
  );
  const data = await response.json();
  assert.equal(data.root.id, 'alice');
  assert.equal(data.page.user.id, 'alice');
  assert.equal(data.page.language, 'ko');
  assert.equal(deps.readSession.mock.callCount(), 1);
  assert.equal(deps.readUser.mock.callCount(), 1);
});

test('concurrent requests never share user or preference values', async () => {
  const deps = dependencies();
  const alice = createRequestContext(
    makeRequest({
      Cookie: `${signed('user', 'alice')}; ${signed('language', 'en')}`,
    }),
    {},
    deps,
  );
  const bob = createRequestContext(
    makeRequest({
      Cookie: `${signed('user', 'bob')}; ${signed('language', 'ko')}`,
    }),
    {},
    deps,
  );
  const users = await Promise.all([alice.getUser(), bob.getUser()]);
  assert.deepEqual(
    users.map((user) => user?.id),
    ['alice', 'bob'],
  );
  assert.equal(alice.getLanguage(), Language.EN);
  assert.equal(bob.getLanguage(), Language.KO);
  assert.equal(deps.readSession.mock.callCount(), 2);
  assert.equal(deps.readUser.mock.callCount(), 2);
});

test('unused authentication and absent/invalid session cookies perform no I/O', async () => {
  const deps = dependencies();
  const unused = createRequestContext(
    makeRequest({ Cookie: signed('user', 'alice') }),
    {},
    deps,
  );
  await unused.localize('common');
  for (const cookie of ['', 'user=invalid', signed('user', '')]) {
    const ctx = createRequestContext(makeRequest({ Cookie: cookie }), {}, deps);
    assert.equal(await ctx.getUser(), null);
    assert.equal(await ctx.getUser(), null);
  }
  assert.equal(deps.readSession.mock.callCount(), 0);
  assert.equal(deps.readUser.mock.callCount(), 0);
});

test('expired sessions and inactive users remain memoized as null', async () => {
  const deps = dependencies();
  deps.readSession.mock.mockImplementation(async () => null);
  const expired = createRequestContext(
    makeRequest({ Cookie: signed('user', 'expired') }),
    {},
    deps,
  );
  assert.deepEqual(await Promise.all([expired.getUser(), expired.getUser()]), [
    null,
    null,
  ]);
  assert.equal(deps.readSession.mock.callCount(), 1);
  assert.equal(deps.readUser.mock.callCount(), 0);

  deps.readSession.mock.mockImplementation(async (key) => ({ id: key }));
  deps.readUser.mock.mockImplementation(async () => null);
  const inactive = createRequestContext(
    makeRequest({ Cookie: signed('user', 'inactive') }),
    {},
    deps,
  );
  assert.deepEqual(await Promise.all([inactive.getUser(), inactive.getUser()]), [
    null,
    null,
  ]);
  assert.equal(deps.readUser.mock.callCount(), 1);
});

test('authentication failures propagate rather than being treated as anonymous', async () => {
  const deps = dependencies();
  const failure = new Error('database unavailable');
  deps.readUser.mock.mockImplementation(async () => {
    throw failure;
  });
  const ctx = createRequestContext(
    makeRequest({ Cookie: signed('user', 'alice') }),
    {},
    deps,
  );
  const results = await Promise.allSettled([ctx.getUser(), ctx.getUser()]);
  for (const result of results) {
    assert.equal(result.status, 'rejected');
    if (result.status === 'rejected') assert.equal(result.reason, failure);
  }
  assert.equal(deps.readUser.mock.callCount(), 1);
  ctx.setUser(null);
  assert.equal(await ctx.getUser(), null);
});

test('cookie parsing and each present cookie signature are evaluated once, including null', () => {
  const request = makeRequest({
    Cookie: [
      signed('language', 'en'),
      'theme=invalid',
      signed('currency', 'USD'),
      signed('user', 'alice'),
      signed('visitor', 'guest'),
    ].join('; '),
  });
  const originalGet = request.headers.get.bind(request.headers);
  const reads = mock.method(request.headers, 'get', originalGet);
  const getSecret = mock.fn(() => secret);
  const cookies = createRequestCookies(request, { ...cookieOptions, getSecret });
  assert.equal(reads.mock.callCount(), 0);
  for (let i = 0; i < 3; i++) {
    assert.equal(cookies.getLanguage(), Language.EN);
    assert.equal(cookies.getTheme(), null);
    assert.equal(cookies.getCurrency(), Currency.USD);
    assert.equal(cookies.getUserSessionKey(), 'alice');
    assert.equal(cookies.getVisitorSessionKey(), 'guest');
  }
  assert.equal(
    reads.mock.calls.filter((call) => call.arguments[0] === 'Cookie').length,
    1,
  );
  assert.equal(getSecret.mock.callCount(), 5);
});

test('language priority and currency fallback remain independent', async () => {
  const deps = dependencies();
  const request = makeRequest({
    Cookie: signed('language', 'en'),
    'Accept-Language': 'ko-KR',
  });
  const ctx = createRequestContext(request, { langOrSlug: 'ko-KR' }, deps);
  assert.equal(ctx.getLanguage(), Language.KO);
  assert.equal(ctx.getCurrency(), Currency.KRW);
  ctx.setLanguage(Language.EN);
  assert.equal(ctx.getLanguage(), Language.KO);
  assert.deepEqual(await ctx.localize(), { greeting: '안녕' });

  const cookieLanguage = createRequestContext(
    request,
    { langOrSlug: 'my-channel' },
    deps,
  );
  assert.equal(cookieLanguage.getLanguage(), Language.EN);
  const headerLanguage = createRequestContext(
    makeRequest({
      Cookie: 'language=invalid',
      'Accept-Language': 'en-US',
    }),
    {},
    deps,
  );
  assert.equal(headerLanguage.getLanguage(), Language.EN);
  assert.equal(headerLanguage.getCurrency(), Currency.USD);
  const fallback = createRequestContext(makeRequest(), {}, deps);
  assert.equal(fallback.getLanguage(), Language.KO);
  assert.equal(fallback.getTheme(), null);
  const unsupported = createRequestContext(
    makeRequest({
      Cookie: signed('currency', 'EUR'),
      'Accept-Language': 'ko-KR',
    }),
    {},
    deps,
  );
  assert.equal(unsupported.getCurrency(), Currency.USD);
});

test('language and currency defaults share a single Accept-Language read', () => {
  const request = makeRequest({ 'Accept-Language': 'en-US' });
  const originalGet = request.headers.get.bind(request.headers);
  const reads = mock.method(request.headers, 'get', originalGet);
  const cookies = createRequestCookies(request, cookieOptions);
  for (let i = 0; i < 3; i++) {
    assert.equal(cookies.getLanguage(), Language.EN);
    assert.equal(cookies.getCurrency(), Currency.USD);
    assert.equal(cookies.getTheme(), null);
  }
  assert.equal(
    reads.mock.calls.filter((call) => call.arguments[0] === 'Cookie').length,
    1,
  );
  assert.equal(
    reads.mock.calls.filter((call) => call.arguments[0] === 'accept-language').length,
    1,
  );
});

test('setting preferences does not read old cookies and changes subsequent translations', async () => {
  const deps = dependencies();
  const request = makeRequest();
  const originalGet = request.headers.get.bind(request.headers);
  const reads = mock.method(request.headers, 'get', originalGet);
  const ctx = createRequestContext(request, {}, deps);
  const languageHeader = ctx.setLanguage(Language.EN);
  const themeHeader = ctx.setTheme(Theme.light);
  const currencyHeader = ctx.setCurrency(Currency.USD);
  assert.equal(reads.mock.callCount(), 0);
  for (const header of [languageHeader, themeHeader, currencyHeader]) {
    assert.match(header, /Max-Age=31536000/);
    assert.match(header, /Path=\/; HttpOnly; Secure; SameSite=Lax/);
  }
  assert.equal(ctx.getTheme(), Theme.light);
  assert.equal(ctx.getCurrency(), Currency.USD);
  assert.deepEqual(await ctx.localize(), { greeting: 'hello' });
  ctx.setLanguage(Language.KO);
  assert.deepEqual(await ctx.localize(), { greeting: '안녕' });
  assert.equal(reads.mock.callCount(), 0);
});

test('settings resource actions use root middleware without loading root/user data', async () => {
  for (const [path, action, body, contentType, cookieName, value] of [
    [
      'theme',
      themeAction,
      JSON.stringify({ theme: 'light' }),
      'application/json',
      'theme',
      'light',
    ],
    [
      'language',
      languageAction,
      'language=en',
      'application/x-www-form-urlencoded',
      'language',
      'en',
    ],
    [
      'currency',
      currencyAction,
      'currency=USD',
      'application/x-www-form-urlencoded',
      'currency',
      'USD',
    ],
  ] as const) {
    const deps = dependencies();
    const rootLoader = mock.fn(() => {
      throw new Error('root loader must not run');
    });
    const handler = createStaticHandler([
      {
        id: 'root',
        path: '/',
        middleware: [createRequestMiddleware(deps)],
        loader: rootLoader,
        children: [{ id: path, path: `api/${path}`, action }],
      },
    ]);
    const request = new Request(`https://boutlet.test/api/${path}`, {
      method: 'POST',
      body,
      headers: { 'Content-Type': contentType, Cookie: signed('user', 'alice') },
    });
    const response = await handler.queryRoute(request, {
      generateMiddlewareResponse: async (query) => query(request) as Promise<Response>,
    });
    assert.ok(response instanceof Response);
    assert.equal(response.status, path === 'theme' ? 204 : 200);
    assert.match(response.headers.get('Set-Cookie')!, new RegExp(`^${cookieName}=`));
    const cookies = createRequestCookies(
      makeRequest({
        Cookie: response.headers.get('Set-Cookie')!.split(';')[0],
      }),
      cookieOptions,
    );
    assert.equal(
      path === 'theme'
        ? cookies.getTheme()
        : path === 'language'
          ? cookies.getLanguage()
          : cookies.getCurrency(),
      value,
    );
    assert.equal(rootLoader.mock.callCount(), 0);
    assert.equal(deps.readSession.mock.callCount(), 0);
    assert.equal(deps.readUser.mock.callCount(), 0);
  }
});

test('document POST loaders see the new language from the action in the same context', async () => {
  const deps = dependencies();
  const response = await documentResponse(
    [
      {
        id: 'root',
        path: '/',
        middleware: [createRequestMiddleware(deps)],
        loader: async ({ context }) => {
          const ctx = getRequestContext(context);
          return { language: ctx.getLanguage(), t: await ctx.localize() };
        },
        children: [{ id: 'language', path: 'api/language', action: languageAction }],
      },
    ],
    new Request('https://boutlet.test/api/language', {
      method: 'POST',
      body: 'language=en',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: signed('language', 'ko'),
      },
    }),
  );
  assert.deepEqual(await response.json(), {
    root: { language: 'en', t: { greeting: 'hello' } },
  });
  assert.equal(deps.readSession.mock.callCount(), 0);
});

test('invalid theme actions retain localized validation errors without authentication', async () => {
  const deps = dependencies();
  deps.loadLocale = createLocaleLoader({
    '../locales/en/common/index.ts': async () =>
      (await import('../locales/en/common/index')).default,
    '../locales/en/error/index.ts': async () =>
      (await import('../locales/en/error/index')).default,
  });
  const handler = createStaticHandler([
    {
      id: 'root',
      path: '/',
      middleware: [createRequestMiddleware(deps)],
      children: [{ id: 'theme', path: 'api/theme', action: themeAction }],
    },
  ]);
  const request = new Request('https://boutlet.test/api/theme', {
    method: 'POST',
    body: JSON.stringify({ theme: 'invalid' }),
    headers: { 'Content-Type': 'application/json', Cookie: signed('language', 'en') },
  });
  const response = await handler.queryRoute(request, {
    generateMiddlewareResponse: async (query) => {
      const result: unknown = await query(request);
      if (result instanceof Response) return result;
      // Framework resource responses serialize data() with its status/headers.
      assert.ok(
        result && typeof result === 'object' && 'data' in result && 'init' in result,
      );
      return Response.json(result.data, result.init as ResponseInit);
    },
  });
  assert.ok(response instanceof Response);
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(typeof body.error.message, 'string');
  assert.match(body.error.message, /invalid/i);
  assert.equal(response.headers.get('Set-Cookie'), null);
  assert.equal(deps.readSession.mock.callCount(), 0);
  assert.equal(deps.readUser.mock.callCount(), 0);
});

test('missing middleware fails explicitly instead of silently constructing another context', () => {
  assert.throws(() => getRequestContext(new RouterContextProvider()));
});
