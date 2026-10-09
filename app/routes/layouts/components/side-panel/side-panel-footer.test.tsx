import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';
import { BOUTLET_APPLICATION } from '~/lib/seo/mobile-app';

import { SidePanelFooter } from './side-panel-footer';

function renderFooter(path: string) {
  const router = createMemoryRouter(
    [
      {
        id: 'root',
        path: '*',
        element: (
          <UiLocaleProvider language="ko">
            <SidePanelFooter />
          </UiLocaleProvider>
        ),
      },
    ],
    {
      initialEntries: [path],
      hydrationData: {
        loaderData: {
          root: {
            lang: 'ko',
            t: {
              legal: {
                footer: '사이트 정보',
                terms: '이용약관',
                privacy: '개인정보처리방침',
              },
            },
          },
        },
      },
    },
  );
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}

test('footer renders language preference buttons and neutral legal links on every page', () => {
  for (const path of [
    '/posts/post/en?ref=share#comment',
    '/ja/explore?q=search',
    '/privacy/ja',
  ]) {
    const html = renderFooter(path);
    assert.match(
      html,
      /<button type="button" lang="en" aria-pressed="false"[^>]*>English<\/button>/,
    );
    assert.match(
      html,
      /<button type="button" lang="ja" aria-pressed="false"[^>]*>日本語<\/button>/,
    );
    assert.match(
      html,
      /<button type="button" lang="ko" aria-pressed="true"[^>]*>한국어<\/button>/,
    );
    assert.match(html, /href="\/terms"[^>]*>이용약관<\/a>/);
    assert.match(html, /href="\/privacy"[^>]*>개인정보처리방침<\/a>/);
    assert.doesNotMatch(html, /href="\/posts|href="\/(?:en|ja|ko)(?:\/|" )/);
  }
});

test('footer keeps shared app store destinations on public and private routes', () => {
  for (const path of ['/', '/ja/explore?q=search', '/settings/account']) {
    const html = renderFooter(path);
    for (const url of [
      BOUTLET_APPLICATION.iosStoreUrl,
      BOUTLET_APPLICATION.androidStoreUrl,
    ]) {
      assert.ok(
        html.includes(`href="${url}" target="_blank" rel="noopener noreferrer"`),
        `Missing external app store link: ${url}`,
      );
    }
    assert.match(html, />App Store</);
    assert.match(html, />Google Play</);
  }
});
