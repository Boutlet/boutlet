import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  createRequestHandler,
  data,
  type HandleDocumentRequestFunction,
  type LoaderFunctionArgs,
  type ServerBuild,
  UNSAFE_decodeViaTurboStream,
  UNSAFE_SingleFetchRedirectSymbol,
} from 'react-router';
import ts from 'typescript';

import { Language } from '~/common/config';
import * as homeRedirect from '~/lib/i18n/home-locale-redirect';
import { getDiscoverySelection } from '~/lib/posts/discovery-posts';
import { homePostsFilter } from '~/lib/posts/home-posts.types';

import { createStreamedList } from '../../lib/create-streamed-list';
import {
  createRequestContext,
  createRequestMiddleware,
  getRequestContext,
  type RequestContext,
} from '../../lib/request-context';
import { createRequestCookies } from '../../services/cookies/cookie.service';
import { PRIVATE_LIST_HEADERS } from '../../services/posts/home-posts.dto';

const cookieOptions = { getSecret: () => 'home-route-test', isSecure: () => false };
const dependencies = {
  readSession: async () => assert.fail('home negotiation must not read sessions'),
  readUser: async () => assert.fail('home negotiation must not read users'),
  loadLocale: async () => ({}),
  createCookies: (request: Request) => createRequestCookies(request, cookieOptions),
};
const cookie = (language: string) =>
  createRequestCookies(new Request('http://localhost/'), cookieOptions)
    .setLanguage(language as Language)
    .split(';', 1)[0];

function fixture() {
  const calls: string[] = [];
  const scopes: unknown[] = [];
  const filters: unknown[] = [];
  const page = { items: [], nextCursor: null, fetchedAt: 100, resources: {} };
  const exports = {} as { homeLoader: (args: unknown) => Promise<any> };
  const code = ts.transpileModule(
    readFileSync(new URL('./home.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    },
  ).outputText;
  const mocks: Record<string, unknown> = {
    'react-router': { data },
    '~/.server/lib/create-streamed-list': { createStreamedList },
    '~/.server/lib/request-context': {
      getRequestContext: (
        context: RequestContext | Parameters<typeof getRequestContext>[0],
      ) => ('getLanguage' in context ? context : getRequestContext(context)),
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_info: unknown, handler: unknown) => handler,
      reportControllerError: () => assert.fail('unexpected controller error'),
    },
    '~/.server/services/posts/home-posts.dto': { PRIVATE_LIST_HEADERS },
    '~/.server/services/posts/home-posts.service': {
      getHomePostsScope: async (ctx: RequestContext) => {
        calls.push('scope');
        return {
          viewerId: (await ctx.getUser())?.id ?? null,
          language: ctx.getLanguage(),
        };
      },
    },
    '~/.server/services/posts/discovery-feed.service': {
      loadDiscoveryFeedPage: async (args: { scope: unknown; filters: unknown }) => {
        calls.push('feed');
        scopes.push(args.scope);
        filters.push(args.filters);
        return page;
      },
    },
    '~/lib/i18n/home-locale-redirect': homeRedirect,
    '~/lib/posts/discovery-posts': { getDiscoverySelection },
    '~/lib/posts/home-posts.types': { homePostsFilter },
  };
  new Function('require', 'exports', code)((name: string) => {
    assert.ok(name in mocks, `Unexpected import ${name}`);
    return mocks[name];
  }, exports);
  const load = (request: Request, url = new URL(request.url)) =>
    exports.homeLoader({
      request,
      url,
      params: {},
      context: createRequestContext(request, {}, dependencies, url),
    });
  const rootLoader = (args: LoaderFunctionArgs) => {
    calls.push('root');
    return { lang: getRequestContext(args.context).getLanguage() };
  };
  const document: HandleDocumentRequestFunction = async (
    _request,
    status,
    headers,
    entry,
  ) => {
    calls.push('document');
    const lang = (entry.staticHandlerContext.loaderData.root as { lang: string }).lang;
    return new Response(`<html lang="${lang}"><body>home</body></html>`, {
      status,
      headers,
    });
  };
  const build = {
    entry: { module: { default: document } },
    routes: {
      root: {
        id: 'root',
        path: '',
        module: {
          default: () => null,
          middleware: [createRequestMiddleware(dependencies)],
          loader: rootLoader,
        },
      },
      home: {
        id: 'home',
        parentId: 'root',
        path: '*',
        module: {
          default: () => null,
          loader: exports.homeLoader,
          headers: ({ loaderHeaders }: { loaderHeaders: Headers }) => loaderHeaders,
        },
      },
    },
    assets: {
      routes: {
        root: {
          id: 'root',
          path: '',
          module: '/root.js',
          imports: [],
          hasLoader: true,
          hasAction: false,
          hasErrorBoundary: false,
        },
        home: {
          id: 'home',
          parentId: 'root',
          path: '*',
          module: '/home.js',
          imports: [],
          hasLoader: true,
          hasAction: false,
          hasErrorBoundary: false,
        },
      },
      entry: { module: '/entry.js', imports: [] },
      url: '/manifest.js',
      version: 'test',
    },
    future: {},
    ssr: true,
    isSpaMode: false,
    prerender: [],
    routeDiscovery: { mode: 'initial', manifestPath: '/__manifest' },
    publicPath: '/',
    assetsBuildDirectory: 'build/client',
  } as unknown as ServerBuild;
  return { calls, scopes, filters, load, handler: createRequestHandler(build, 'test') };
}

function request(path: string, headers: HeadersInit = {}) {
  return new Request(`https://www.boutlet.io${path}`, { headers });
}
function privateHeaders(response: Response) {
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  for (const token of ['cookie', 'accept-language'])
    assert.ok(response.headers.get('Vary')?.toLowerCase().split(/,\s*/).includes(token));
}

test('home loader negotiates signed preference, browser language or default before creating a feed stream', async () => {
  for (const [headers, locale] of [
    [{ Cookie: cookie('ko'), 'Accept-Language': 'ja' }, 'ko'],
    [{ 'Accept-Language': 'ja-JP' }, 'ja'],
    [{ 'Accept-Language': 'fr' }, 'en'],
    [{}, 'en'],
  ] as const) {
    const f = fixture();
    await assert.rejects(
      f.load(request('/?sort=latest&type=signal', headers)),
      (error) => {
        assert.ok(error instanceof Response);
        assert.equal(error.status, 302);
        assert.equal(error.headers.get('Location'), `/${locale}?sort=latest&type=signal`);
        assert.equal(error.headers.has('X-Remix-Replace'), false);
        privateHeaders(error);
        return true;
      },
    );
    assert.deepEqual(f.calls, []);
  }
});

test('explicit home URL wins over preferences and feeds keep their filter and private scope', async () => {
  for (const language of ['en', 'ja', 'ko']) {
    const f = fixture();
    const result = await f.load(
      request(`/${language}?sort=latest&type=signal`, {
        Cookie: cookie('ko'),
        'Accept-Language': 'ja',
      }),
    );
    await result.data.posts;
    assert.deepEqual(result.data.scope, { viewerId: null, language });
    assert.equal(result.data.selection.sort, 'latest');
    assert.equal(result.data.selection.type, 'signal');
    assert.deepEqual(f.calls, ['scope', 'feed']);
    assert.deepEqual(f.scopes, [{ viewerId: null, language }]);
    privateHeaders(new Response(null, result.init));
  }
});

test('home aliases preserve public query state and normalize permanently before scope or feed work', async () => {
  for (const path of ['/EN', '/ja/', '/KO/']) {
    const f = fixture();
    const url = new URL(`https://www.boutlet.io${path}?sort=popular&type=recruitment`);
    await assert.rejects(f.load(request(`${path}.data?_routes=home`), url), (error) => {
      assert.ok(error instanceof Response);
      assert.equal(error.status, 308);
      assert.equal(
        error.headers.get('Location'),
        `${path.toLowerCase().replace(/\/$/, '')}${url.search}`,
      );
      assert.ok(!error.headers.get('Location')?.includes('_routes'));
      privateHeaders(error);
      return true;
    });
    assert.deepEqual(f.calls, []);
  }
});

test('real document negotiation redirects before root and feed loaders, then renders canonical localized HTML', async () => {
  const f = fixture();
  const response = await f.handler(
    request('/?sort=latest&type=signal', { Cookie: cookie('ja') }),
  );
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('Location'), '/ja?sort=latest&type=signal');
  privateHeaders(response);
  assert.deepEqual(f.calls, []);
  assert.equal(await response.text(), '');
  const destination = await f.handler(
    request(response.headers.get('Location')!, { Cookie: cookie('ko') }),
  );
  assert.equal(destination.status, 200);
  assert.match(await destination.text(), /<html lang="ja"/);
  assert.deepEqual(f.scopes, [{ viewerId: null, language: 'ja' }]);
  assert.ok(
    destination.headers.getSetCookie().some((value) => value.startsWith('language=')),
  );
  privateHeaders(destination);
});

test('normalized single-fetch home redirects, including root-only requests, run before every loader', async () => {
  for (const path of [
    '/_.data',
    '/_.data?_routes=root',
    '/JA/_.data?_routes=root&sort=latest',
  ]) {
    const f = fixture();
    const response = await f.handler(request(path, { Cookie: cookie('ko') }));
    assert.ok([202, 302, 308].includes(response.status), `${path}: ${response.status}`);
    assert.ok(response.body);
    const decoded = await UNSAFE_decodeViaTurboStream(response.body, globalThis);
    const payload = decoded.value as Record<
      symbol,
      {
        redirect: string;
        status: number;
        replace: boolean;
      }
    >;
    const result = payload[UNSAFE_SingleFetchRedirectSymbol];
    assert.ok(result, `Missing framework redirect for ${path}`);
    assert.equal(result.redirect, path.startsWith('/JA') ? '/ja?sort=latest' : '/ko');
    assert.equal(result.status, path.startsWith('/JA') ? 308 : 302);
    assert.equal(result.replace, false);
    assert.ok(!result.redirect.includes('_routes'));
    privateHeaders(response);
    assert.deepEqual(f.calls, []);
  }
});
