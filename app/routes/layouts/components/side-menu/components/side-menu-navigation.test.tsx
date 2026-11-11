import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';

import SideMenuNavigation from './side-menu-navigation';

function renderNavigation(language: string, pathname: string) {
  const router = createMemoryRouter(
    [
      {
        id: 'root',
        path: '*',
        element: (
          <UiLocaleProvider language={language}>
            <SideMenuNavigation />
          </UiLocaleProvider>
        ),
      },
    ],
    {
      initialEntries: [pathname],
      hydrationData: { loaderData: { root: { lang: language, user: null } } },
    },
  );
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}

test('sidebar home links use the UI locale while other destinations stay neutral', () => {
  for (const language of ['en', 'ja', 'ko']) {
    const html = renderNavigation(language, `/${language}/channels/crypto`);
    assert.deepEqual(
      [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
      [
        `/${language}`,
        '/explore',
        '/channels',
        '/leaderboard',
        '/activity',
        '/bookmarks',
        '/outlet',
        '/markets',
      ],
    );
    const channelLink = html.match(/<a\b[^>]*href="\/channels"[^>]*>/)?.[0];
    assert.match(channelLink ?? '', /aria-current="page"/);
  }
});

test('sidebar recognizes localized home and market URLs without propagating their prefixes', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const [pathname, destination] of [
      [`/${language}`, `/${language}`],
      [`/${language}/markets/BTC`, '/markets'],
    ]) {
      const html = renderNavigation(language, pathname);
      const activeLinks = [...html.matchAll(/<a\b[^>]*aria-current="page"[^>]*>/g)];
      assert.equal(activeLinks.length, 1);
      assert.ok(activeLinks[0][0].includes(`href="${destination}"`));
    }
  }
});

test('Outlet navigation stays neutral and remains active on purchased content', () => {
  const html = renderNavigation('ko', '/outlet/library');
  const active = [...html.matchAll(/<a\b[^>]*aria-current="page"[^>]*>/g)];
  assert.equal(active.length, 1);
  assert.match(active[0][0], /href="\/outlet"/);
  assert.match(html, /아울렛/);
});
