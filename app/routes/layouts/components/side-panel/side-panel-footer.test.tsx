import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';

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

test('footer renders crawlable root language shortcuts independent of the current post or page', () => {
  for (const path of [
    '/posts/post/en?ref=share#comment',
    '/ja/explore?q=search',
    '/privacy/ja',
  ]) {
    const html = renderFooter(path);
    assert.match(html, /href="\/en" lang="en"[^>]*>English<\/a>/);
    assert.match(html, /href="\/ja" lang="ja"[^>]*>日本語<\/a>/);
    assert.match(html, /href="\/ko" lang="ko" aria-current="true"[^>]*>한국어<\/a>/);
    assert.match(html, /href="\/terms\/ko"[^>]*>이용약관<\/a>/);
    assert.match(html, /href="\/privacy\/ko"[^>]*>개인정보처리방침<\/a>/);
    assert.doesNotMatch(html, /href="\/posts|href="\/(?:en|ja|ko)\/explore/);
  }
});
