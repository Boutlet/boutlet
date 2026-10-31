import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import {
  createMemoryRouter,
  type LoaderFunctionArgs,
  Outlet,
  RouterContextProvider,
  RouterProvider,
} from 'react-router';

import { languageAction } from '~/.server/controllers/settings/language.controller';
import {
  createRequestMiddleware,
  getRequestContext,
} from '~/.server/lib/request-context';
import { createRequestCookies } from '~/.server/services/cookies/cookie.service';
import { Language } from '~/common/config';
import type { LanguageNavigationOptions } from '~/lib/i18n/language-target';
import { shouldRevalidateRouteLanguage } from '~/lib/i18n/route-language-revalidation';

import { useLanguage } from './use-language';

const cookieOptions = {
  getSecret: () => 'language-navigation-test-secret',
  isSecure: () => false,
};

function createLanguageHarness(
  t: TestContext,
  path: string,
  initialLanguage: Language,
  options: LanguageNavigationOptions = {},
) {
  let cookie = createRequestCookies(new Request('http://localhost/'), cookieOptions)
    .setLanguage(initialLanguage)
    .split(';', 1)[0];
  const calls: string[] = [];
  const middleware = createRequestMiddleware({
    readSession: async () => {
      throw new Error('Language settings must not load authentication');
    },
    readUser: async () => {
      throw new Error('Language settings must not load a user');
    },
    loadLocale: async () => {
      throw new Error('This navigation fixture must not load dictionaries');
    },
    createCookies: (request) => createRequestCookies(request, cookieOptions),
  });

  async function serverRequest(
    args: LoaderFunctionArgs,
    respond: (
      context: RouterContextProvider,
      request: Request,
    ) => Response | Promise<Response>,
  ) {
    const headers = new Headers(args.request.headers);
    headers.set('Cookie', cookie);
    const request = new Request(args.request, { headers });
    const context = new RouterContextProvider();
    calls.push(`${request.method}:${args.url.pathname}`);
    const response = await middleware({ ...args, request, context }, () =>
      Promise.resolve(respond(context, request)),
    );
    assert.ok(response instanceof Response);
    for (const header of response.headers.getSetCookie()) {
      if (header.startsWith('language=')) cookie = header.split(';', 1)[0];
    }
    return response;
  }

  let controls: ReturnType<typeof useLanguage>;
  function LanguageControls({
    observe,
  }: {
    observe: (value: ReturnType<typeof useLanguage>) => void;
  }) {
    observe(useLanguage(options));
    return null;
  }
  const controlsElement = (
    <LanguageControls
      observe={(value) => {
        controls = value;
      }}
    />
  );

  const languages = Object.values(Language);
  const router = createMemoryRouter(
    [
      {
        id: 'root',
        path: '/',
        element: <Outlet />,
        loader: (args) =>
          serverRequest(args, (context) =>
            Response.json({ lang: getRequestContext(context).getLanguage() }),
          ),
        shouldRevalidate: ({ currentUrl, nextUrl, defaultShouldRevalidate }) =>
          shouldRevalidateRouteLanguage(currentUrl, nextUrl, defaultShouldRevalidate),
        children: [
          ...languages.map((language) => ({
            id: `localized-home-${language}`,
            path: language,
            element: controlsElement,
            loader: () => null,
          })),
          {
            id: 'home',
            index: true,
            element: controlsElement,
            loader: () => null,
          },
          {
            id: 'explore',
            path: 'explore',
            element: controlsElement,
            loader: () => null,
          },
          {
            id: 'post',
            path: 'posts/:postId/:lang?',
            element: controlsElement,
            loader: () => null,
          },
          {
            id: 'language',
            path: 'api/language',
            action: (args) =>
              serverRequest(args, async (context, request) => {
                const response = await languageAction({ ...args, context, request });
                assert.ok(response instanceof Response);
                return response;
              }),
          },
        ],
      },
    ],
    {
      initialEntries: [path],
      hydrationData: {
        loaderData: {
          root: { lang: initialLanguage },
          home: null,
          explore: null,
          post: null,
          ...Object.fromEntries(
            languages.map((language) => [`localized-home-${language}`, null]),
          ),
        },
      },
    },
  );
  t.after(() => router.dispose());

  let submission: Promise<void>;
  const routerFetch = router.fetch;
  t.mock.method(router, 'fetch', (...args: Parameters<typeof router.fetch>) => {
    // SSR does not mount useFetcher's registration effect. Keep its real fetcher
    // alive here so this fixture observes the same action/revalidation sequence.
    router.getFetcher(args[0]);
    submission = routerFetch(...args);
    return submission;
  });
  renderToStaticMarkup(<RouterProvider router={router} />);
  assert.ok(controls);

  return {
    calls,
    router,
    getLanguageHref: (language: Language) => controls[3](language),
    savedLanguage: () =>
      createRequestCookies(
        new Request('http://localhost/', { headers: { Cookie: cookie } }),
        cookieOptions,
      ).getLanguage(),
    async setLanguage(language: Language) {
      controls[1](language);
      assert.ok(submission, 'the real hook submits its settings action');
      await submission;
    },
  };
}

test('localized home settings save the selected preference before leaving the old home URL', async (t) => {
  for (const [path, initialLanguage, nextLanguage, destination] of [
    ['/', Language.KO, Language.EN, '/en'],
    ['/ko', Language.KO, Language.EN, '/en'],
    ['/ja/', Language.JA, Language.EN, '/en'],
    ['/en?sort=latest#feed', Language.EN, Language.JA, '/ja?sort=latest#feed'],
  ] as const) {
    await t.test(path, async (t) => {
      const harness = createLanguageHarness(t, path, initialLanguage);
      const href = harness.getLanguageHref(nextLanguage);
      assert.equal(href, destination);

      await harness.setLanguage(nextLanguage);
      assert.deepEqual(harness.calls, ['POST:/api/language']);
      assert.equal(harness.savedLanguage(), nextLanguage);

      // The project uses SSR rendering in tests, which does not run the hook's
      // idle effect. Continue with its actual destination through the real router.
      await harness.router.navigate(href);
      assert.equal(harness.router.state.location.pathname, `/${nextLanguage}`);
      assert.equal(harness.router.state.loaderData.root.lang, nextLanguage);
      assert.equal(harness.savedLanguage(), nextLanguage);
      assert.deepEqual(harness.calls, ['POST:/api/language', `GET:/${nextLanguage}`]);
    });
  }
});

test('neutral page settings retain normal action revalidation', async (t) => {
  for (const path of ['/explore?q=btc#results']) {
    await t.test(path, async (t) => {
      const harness = createLanguageHarness(t, path, Language.KO);
      assert.equal(harness.getLanguageHref(Language.EN), path);

      await harness.setLanguage(Language.EN);
      const pathname = new URL(path, 'http://localhost').pathname;
      assert.deepEqual(harness.calls, ['POST:/api/language', `GET:${pathname}`]);
      assert.equal(harness.router.state.location.pathname, pathname);
      assert.equal(harness.router.state.loaderData.root.lang, Language.EN);
      assert.equal(harness.savedLanguage(), Language.EN);
    });
  }
});

test('root-destination settings save the preference before entering the selected home', async (t) => {
  const harness = createLanguageHarness(
    t,
    '/posts/post/ko?ref=share#comment',
    Language.KO,
    { destination: 'root' },
  );
  assert.equal(harness.getLanguageHref(Language.JA), '/ja');
  await harness.setLanguage(Language.JA);
  assert.equal(harness.savedLanguage(), Language.JA);
  assert.deepEqual(harness.calls, ['POST:/api/language', 'GET:/posts/post/ko']);
  await harness.router.navigate('/ja');
  assert.equal(harness.router.state.location.pathname, '/ja');
  assert.equal(harness.router.state.loaderData.root.lang, Language.JA);
  assert.equal(harness.savedLanguage(), Language.JA);
});

test('changing global settings retains explicit post content language and navigation state', async (t) => {
  const path = '/posts/post/ja?ref=share#comment';
  const harness = createLanguageHarness(t, path, Language.KO);
  assert.equal(harness.getLanguageHref(Language.EN), path);

  await harness.setLanguage(Language.EN);
  assert.deepEqual(harness.calls, ['POST:/api/language', 'GET:/posts/post/ja']);
  assert.equal(harness.router.state.location.pathname, '/posts/post/ja');
  assert.equal(harness.router.state.location.search, '?ref=share');
  assert.equal(harness.router.state.location.hash, '#comment');
  assert.equal(harness.router.state.loaderData.root.lang, Language.EN);
  assert.equal(harness.savedLanguage(), Language.EN);
});
