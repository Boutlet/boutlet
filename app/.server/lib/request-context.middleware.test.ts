import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createRequestHandler,
  type HandleDocumentRequestFunction,
  type LoaderFunctionArgs,
  RouterContextProvider,
  type ServerBuild,
} from 'react-router';

import { Language } from '~/common/config';

import { createRequestCookies } from '../services/cookies/cookie.service';
import { verifySignedCookie } from '../services/cookies/utils/cookie-utils';
import {
  createRequestContext,
  createRequestMiddleware,
  getRequestContext,
} from './request-context';

const cookieOptions = {
  getSecret: () => 'localized-home-test-secret',
  isSecure: () => true,
};
const dependencies = {
  readSession: async () => {
    throw new Error('Language persistence must not load authentication');
  },
  readUser: async () => {
    throw new Error('Language persistence must not load a user');
  },
  loadLocale: async () => {
    throw new Error('Language persistence must not load dictionaries');
  },
  createCookies: (request: Request) => createRequestCookies(request, cookieOptions),
};

function argsFor(request: Request, url = new URL(request.url)) {
  return { request, url, context: new RouterContextProvider(), params: {}, pattern: '*' };
}

async function runMiddleware(request: Request, response = new Response('home')) {
  const result = await createRequestMiddleware(dependencies)(
    argsFor(request),
    async () => response,
  );
  assert.equal(result, response);
  return response;
}

function languageCookie(response: Response, language: Language) {
  const headers = response.headers
    .getSetCookie()
    .filter((header) => header.startsWith('language='));
  assert.equal(headers.length, 1, 'one language cookie is appended');
  const header = headers[0];
  const signedValue = decodeURIComponent(
    header.split(';', 1)[0].slice('language='.length),
  );
  assert.equal(verifySignedCookie(signedValue, cookieOptions.getSecret()), language);
  assert.match(header, /; Path=\/(?:;|$)/);
  assert.match(header, /; Max-Age=31536000(?:;|$)/);
  assert.match(header, /; HttpOnly(?:;|$)/);
  assert.match(header, /; Secure(?:;|$)/);
  assert.match(header, /; SameSite=Lax(?:;|$)/);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  return header.split(';', 1)[0];
}

function savedLanguageCookie(language: Language) {
  return createRequestCookies(new Request('https://www.boutlet.io/'), cookieOptions)
    .setLanguage(language)
    .split(';', 1)[0];
}

test('localized home GETs save each signed language and carry it to a neutral request', async () => {
  for (const language of Object.values(Language)) {
    const otherLanguage = language === Language.KO ? Language.JA : Language.KO;
    for (const path of [
      `/${language}`,
      `/${language}/`,
      `/${language.toUpperCase()}?from=menu`,
    ]) {
      const response = await runMiddleware(
        new Request(`https://www.boutlet.io${path}`, {
          headers: {
            Cookie: savedLanguageCookie(otherLanguage),
            'Accept-Language': `${otherLanguage};q=1`,
          },
        }),
      );
      const cookie = languageCookie(response, language);
      const neutralRequest = new Request('https://www.boutlet.io/explore', {
        headers: { Cookie: cookie, 'Accept-Language': `${otherLanguage};q=1` },
      });
      assert.equal(
        createRequestContext(neutralRequest, {}, dependencies).getLanguage(),
        language,
        path,
      );
      const neutralResponse = await runMiddleware(neutralRequest);
      assert.deepEqual(neutralResponse.headers.getSetCookie(), []);
    }
  }
});

test('home language is saved even when it already matches Accept-Language without a cookie', async () => {
  for (const language of Object.values(Language)) {
    const response = await runMiddleware(
      new Request(`https://www.boutlet.io/${language}`, {
        headers: { 'Accept-Language': language },
      }),
    );
    languageCookie(response, language);
  }
});

test('home persistence appends cookies while preserving the downstream response and body', async () => {
  const response = new Response('rendered home', {
    status: 201,
    statusText: 'Created',
    headers: { 'Cache-Control': 'public, max-age=600', 'X-Loader': 'preserved' },
  });
  response.headers.append('Set-Cookie', 'visitor=existing; Path=/; HttpOnly');
  response.headers.append('Set-Cookie', 'theme=dark; Path=/; HttpOnly');
  const body = response.body;
  const request = new Request('https://www.boutlet.io/ja');
  const args = argsFor(request);
  let called = 0;
  const result = await createRequestMiddleware(dependencies)(args, async () => {
    called++;
    assert.equal(getRequestContext(args.context).getLanguage(), Language.JA);
    return response;
  });
  assert.equal(called, 1);
  assert.equal(result, response);
  assert.equal(response.body, body);
  assert.equal(response.status, 201);
  assert.equal(response.statusText, 'Created');
  assert.equal(response.headers.get('X-Loader'), 'preserved');
  assert.deepEqual(response.headers.getSetCookie().slice(0, 2), [
    'visitor=existing; Path=/; HttpOnly',
    'theme=dark; Path=/; HttpOnly',
  ]);
  languageCookie(response, Language.JA);
  assert.equal(await response.text(), 'rendered home');
});

test('neutral, post, legal, localized subpage and resource URLs do not save a language', async () => {
  for (const path of [
    '/',
    '/explore',
    '/posts/article/ja',
    '/privacy/ja',
    '/terms/en',
    '/ja/explore',
    '/ko/markets/BTC',
    '/en/channels/crypto',
    '/resources/markets/assets',
    '/ja/extra',
    '/en-US',
    '/japanese',
  ]) {
    const response = await runMiddleware(
      new Request(`https://www.boutlet.io${path}`, {
        headers: { 'Accept-Language': 'ko', 'X-Boutlet-Language': 'ja' },
      }),
      new Response('page', { headers: { 'Cache-Control': 'public, max-age=60' } }),
    );
    assert.deepEqual(response.headers.getSetCookie(), [], path);
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=60', path);
  }
});

test('POST and HEAD requests do not persist a home language', async () => {
  for (const method of ['POST', 'HEAD']) {
    const response = await runMiddleware(
      new Request('https://www.boutlet.io/ja', { method }),
    );
    assert.deepEqual(response.headers.getSetCookie(), [], method);
    assert.equal(response.headers.get('Cache-Control'), null, method);
  }
});

test('redirects, failed responses and thrown downstream errors do not persist a home language', async () => {
  for (const status of [302, 400, 404, 500]) {
    const response = new Response('downstream response', {
      status,
      headers: {
        'Set-Cookie': 'visitor=existing; Path=/',
        'Cache-Control': 'public, max-age=60',
      },
    });
    const body = response.body;
    await runMiddleware(new Request('https://www.boutlet.io/ja'), response);
    assert.equal(response.status, status);
    assert.equal(response.body, body);
    assert.deepEqual(response.headers.getSetCookie(), ['visitor=existing; Path=/']);
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=60');
    assert.equal(await response.text(), 'downstream response');
  }
  const error = new Error('downstream failure');
  await assert.rejects(
    async () =>
      createRequestMiddleware(dependencies)(
        argsFor(new Request('https://www.boutlet.io/ja')),
        async () => {
          throw error;
        },
      ),
    (value) => value === error,
  );
});

test('the supplied normalized URL selects the request language and cookie without language params', async () => {
  const request = new Request('https://www.boutlet.io/ja.data?_routes=root', {
    headers: { Cookie: savedLanguageCookie(Language.KO), 'Accept-Language': 'en' },
  });
  const url = new URL('https://www.boutlet.io/ja');
  assert.equal(
    createRequestContext(request, {}, dependencies, url).getLanguage(),
    Language.JA,
  );
  const args = argsFor(request, url);
  const response = new Response('home');
  await createRequestMiddleware(dependencies)(args, async () => {
    assert.equal(getRequestContext(args.context).getLanguage(), Language.JA);
    return response;
  });
  languageCookie(response, Language.JA);
});

type LoaderCall = { id: string; pathname: string; language: Language };

function routerFixture(calls: LoaderCall[]) {
  const loader = (id: string) => (args: LoaderFunctionArgs) => {
    const language = getRequestContext(args.context).getLanguage();
    calls.push({ id, pathname: args.url.pathname, language });
    return { language };
  };
  const document: HandleDocumentRequestFunction = async (_request, status, headers) =>
    new Response('home document', { status, headers });
  const build = {
    entry: { module: { default: document } },
    routes: {
      root: {
        id: 'root',
        path: '',
        module: {
          default: () => null,
          middleware: [createRequestMiddleware(dependencies)],
          loader: loader('root'),
        },
      },
      page: {
        id: 'page',
        parentId: 'root',
        path: '*',
        module: { default: () => null, loader: loader('page') },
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
        page: {
          id: 'page',
          parentId: 'root',
          path: '*',
          module: '/page.js',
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
  return createRequestHandler(build, 'test');
}

test('real React Router document and single-fetch home requests persist language, including root-only fetches', async () => {
  for (const [path, pathname, ids] of [
    ['/ja', '/ja', ['root', 'page']],
    ['/ja.data', '/ja', ['root', 'page']],
    ['/ja/_.data', '/ja/', ['root', 'page']],
    ['/ja.data?_routes=root', '/ja', ['root']],
    ['/ja/_.data?_routes=root', '/ja/', ['root']],
  ] as const) {
    const calls: LoaderCall[] = [];
    const handler = routerFixture(calls);
    const response = await handler(
      new Request(`https://www.boutlet.io${path}`, {
        headers: { Cookie: savedLanguageCookie(Language.KO), 'Accept-Language': 'en' },
      }),
    );
    await response.text();
    assert.equal(response.status, 200, path);
    assert.deepEqual(
      calls.sort((left, right) => left.id.localeCompare(right.id)),
      ids
        .map((id) => ({ id, pathname, language: Language.JA }))
        .sort((left, right) => left.id.localeCompare(right.id)),
      path,
    );
    const cookie = languageCookie(response, Language.JA);
    calls.length = 0;
    const neutralResponse = await handler(
      new Request('https://www.boutlet.io/explore.data?_routes=root', {
        headers: { Cookie: cookie, 'Accept-Language': 'ko' },
      }),
    );
    await neutralResponse.text();
    assert.equal(neutralResponse.status, 200);
    assert.deepEqual(calls, [
      { id: 'root', pathname: '/explore', language: Language.JA },
    ]);
    assert.deepEqual(neutralResponse.headers.getSetCookie(), []);
  }
});
