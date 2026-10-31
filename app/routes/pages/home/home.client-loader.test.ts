import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  createMemoryRouter,
  type LoaderFunctionArgs,
  RouterContextProvider,
} from 'react-router';
import ts from 'typescript';

import {
  createRequestContext,
  createRequestMiddleware,
  getRequestContext,
} from '~/.server/lib/request-context';
import { createRequestCookies } from '~/.server/services/cookies/cookie.service';
import type { Language } from '~/common/config';
import * as homeLocale from '~/common/utils/site-home-locale';
import * as homeRedirect from '~/lib/i18n/home-locale-redirect';
import { shouldRevalidateRouteLanguage } from '~/lib/i18n/route-language-revalidation';
import { loadCachedList } from '~/lib/lists/cached-list-loader';
import { setListSession } from '~/lib/lists/list-session';
import * as discovery from '~/lib/posts/discovery-posts';
import * as homePosts from '~/lib/posts/home-posts.types';
import { createQueryClient } from '~/lib/query-client';

const cookieOptions = { getSecret: () => 'cached-home-test', isSecure: () => false };
const origin = 'https://www.boutlet.io';
const path = (location: { pathname: string; search: string; hash: string }) =>
  `${location.pathname}${location.search}${location.hash}`;

function fixture({
  entries = ['/posts/post/en'],
  index = entries.length - 1,
  language = 'ja',
  cachedLanguage = 'ko',
  query = '?sort=latest&type=signal',
}: {
  entries?: string[];
  index?: number;
  language?: 'en' | 'ja' | 'ko';
  cachedLanguage?: string;
  query?: string;
} = {}) {
  const client = createQueryClient();
  const selection = discovery.getDiscoverySelection(new URLSearchParams(query));
  const data = {
    pages: [
      {
        items: [{ id: 'cached-first' }],
        fetchedAt: 100,
        nextCursor: 'next',
        resources: {},
      },
      {
        items: [{ id: 'cached-second' }],
        fetchedAt: 101,
        nextCursor: null,
        resources: {},
      },
    ],
    pageParams: [null, 'next'],
  };
  const keyFor = (locale: string) =>
    homePosts.homePostsKey(
      { viewerId: null, language: locale },
      selection.sort,
      selection,
    );
  for (const locale of ['en', 'ja', 'ko']) client.setQueryData(keyFor(locale), data);
  setListSession(client, { viewerId: null, language: cachedLanguage });
  let browserHref = `${origin}${entries[index]}`;
  let savedCookie = createRequestCookies(new Request(origin), cookieOptions)
    .setLanguage(language as Language)
    .split(';', 1)[0];
  const requests: string[] = [];
  const dependencies = {
    readSession: async () => assert.fail('no auth lookup'),
    readUser: async () => assert.fail('no user lookup'),
    loadLocale: async () => ({}),
    createCookies: (request: Request) => createRequestCookies(request, cookieOptions),
  };
  const middleware = createRequestMiddleware(dependencies);
  const exports = {} as { clientLoader: (args: unknown) => Promise<any> };
  const code = ts.transpileModule(
    readFileSync(new URL('./home.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const mocks: Record<string, unknown> = {
    '~/common/utils/site-home-locale': homeLocale,
    '~/lib/i18n/home-locale-redirect': homeRedirect,
    '~/lib/lists/cached-list-loader': { loadCachedList },
    '~/lib/posts/discovery-posts': discovery,
    '~/lib/posts/home-posts.types': homePosts,
    '~/lib/posts/home-posts-cache': { consumeHomePostsReload: () => false },
    '~/lib/query-client': { getQueryClient: () => client },
    '~/components/page-seo': { pageSeoRouteHandle: { pageSeo: true } },
  };
  new Function('require', 'exports', 'window', code)(
    (name: string) => mocks[name] ?? {},
    exports,
    {
      location: {
        get href() {
          return browserHref;
        },
      },
    },
  );
  async function serverLoader(args: LoaderFunctionArgs) {
    requests.push(path(args.url));
    const url = new URL(args.url);
    url.hash = '';
    const request = new Request(url, {
      headers: { Cookie: savedCookie, 'Accept-Language': 'en' },
      signal: args.request.signal,
    });
    const context = new RouterContextProvider();
    let result: unknown;
    const response = await middleware({ ...args, request, url, context }, async () => {
      result = {
        scope: { viewerId: null, language: getRequestContext(context).getLanguage() },
        posts: Promise.resolve(data.pages[0]),
      };
      return Response.json({});
    });
    assert.ok(response instanceof Response);
    for (const value of response.headers.getSetCookie())
      if (value.startsWith('language=')) savedCookie = value.split(';', 1)[0];
    if ([302, 308].includes(response.status)) throw response;
    return result;
  }
  const loader = (args: LoaderFunctionArgs) =>
    exports.clientLoader({ ...args, serverLoader: () => serverLoader(args) });
  const router = createMemoryRouter(
    [
      {
        id: 'root',
        path: '/',
        shouldRevalidate: ({ currentUrl, nextUrl, defaultShouldRevalidate }) =>
          shouldRevalidateRouteLanguage(currentUrl, nextUrl, defaultShouldRevalidate),
        loader: (args) => {
          const request = new Request(args.request, { headers: { Cookie: savedCookie } });
          return {
            lang: createRequestContext(request, {}, dependencies, args.url).getLanguage(),
          };
        },
        children: [
          { index: true, id: 'home', loader },
          ...['en', 'ja', 'ko'].map((locale) => ({
            path: locale,
            id: `home-${locale}`,
            loader,
          })),
          { path: 'posts/:postId/:lang?', id: 'post', loader: () => null },
          { path: 'start', id: 'start', loader: () => null },
        ],
      },
    ],
    {
      initialEntries: entries,
      initialIndex: index,
      hydrationData: {
        loaderData: { root: { lang: cachedLanguage }, post: null, start: null },
      },
    },
  );
  const unsubscribe = router.subscribe((state) => {
    if (state.navigation.state === 'idle')
      browserHref = `${origin}${path(state.location)}`;
  });
  return {
    router,
    requests,
    data,
    keyFor,
    client,
    popBrowserTo: (destination: string) => {
      browserHref = `${origin}${destination}`;
    },
    dispose: () => {
      unsubscribe();
      router.dispose();
      client.clear();
    },
  };
}

test('a cached legacy home PUSH negotiates on the server, keeps query/hash and preserves detail history', async (t) => {
  const f = fixture();
  t.after(f.dispose);
  await f.router.navigate('/?sort=latest&type=signal#feed');
  assert.equal(path(f.router.state.location), '/ja?sort=latest&type=signal#feed');
  assert.equal(f.router.state.historyAction, 'PUSH');
  assert.equal(f.router.state.loaderData.root.lang, 'ja');
  assert.equal(f.requests[0], '/?sort=latest&type=signal#feed');
  assert.equal(f.client.getQueryData(f.keyFor('ko')), f.data);
  assert.equal(f.client.getQueryData(f.keyFor('ja')), f.data);
  await f.router.navigate(-1);
  assert.equal(f.router.state.location.pathname, '/posts/post/en');
  const before = f.requests.length;
  await f.router.navigate(1);
  assert.equal(path(f.router.state.location), '/ja?sort=latest&type=signal#feed');
  assert.equal(f.requests.length, before, 'forward restores the existing locale cache');
  assert.equal(f.client.getQueryData(f.keyFor('ja')), f.data);
});

test('a legacy alias POP replaces only the selected alias and preserves its neighboring entries', async (t) => {
  const alias = '/?sort=latest&type=signal#feed';
  const f = fixture({ entries: ['/start', alias, '/posts/post/en'] });
  t.after(f.dispose);
  // Browser POP updates window.location before React Router invokes a client loader.
  f.popBrowserTo(alias);
  await f.router.navigate(-1);
  assert.equal(path(f.router.state.location), '/ja?sort=latest&type=signal#feed');
  assert.equal(f.router.state.historyAction, 'REPLACE');
  f.popBrowserTo('/start');
  await f.router.navigate(-1);
  assert.equal(f.router.state.location.pathname, '/start');
  f.popBrowserTo('/ja?sort=latest&type=signal#feed');
  await f.router.navigate(1);
  assert.equal(f.router.state.location.pathname, '/ja');
  f.popBrowserTo('/posts/post/en');
  await f.router.navigate(1);
  assert.equal(f.router.state.location.pathname, '/posts/post/en');
});

test('a case/trailing alias uses URL language and cached content only after canonical navigation', async (t) => {
  const f = fixture({ language: 'ko', cachedLanguage: 'en' });
  t.after(f.dispose);
  await f.router.navigate('/EN/?sort=latest&type=signal#feed');
  assert.equal(path(f.router.state.location), '/en?sort=latest&type=signal#feed');
  assert.equal(f.requests.length, 1, 'the alias is verified even with an English cache');
  assert.equal(f.router.state.historyAction, 'PUSH');
  await f.router.navigate(-1);
  assert.equal(f.router.state.location.pathname, '/posts/post/en');
});

test('canonical home cache hits preserve every page and fetchedAt without a server hop', async (t) => {
  const f = fixture({ language: 'ja', cachedLanguage: 'ja' });
  t.after(f.dispose);
  await f.router.navigate('/ja?sort=latest&type=signal#feed');
  assert.deepEqual(f.requests, []);
  assert.equal(f.client.getQueryData(f.keyFor('ja')), f.data);
  assert.equal(f.data.pages.length, 2);
  assert.equal(f.data.pages[0].fetchedAt, 100);
});

test('an explicit home never reuses the previous locale session despite having a cache', async (t) => {
  const f = fixture({ language: 'ko', cachedLanguage: 'ko' });
  t.after(f.dispose);
  await f.router.navigate('/ja?sort=latest&type=signal#feed');
  assert.deepEqual(f.requests, ['/ja?sort=latest&type=signal#feed']);
  assert.equal(f.router.state.loaderData.root.lang, 'ja');
  assert.equal(f.router.state.loaderData['home-ja'].scope.language, 'ja');
  assert.equal(f.client.getQueryData(f.keyFor('ko')), f.data);
  assert.equal(f.client.getQueryData(f.keyFor('ja')), f.data);
});
