import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { SidePanelPostSection } from './side-panel-sections';

const scope = { viewerId: null, language: 'ko' };
function render(page: HomePostsPage | null) {
  const client = new QueryClient();
  try {
    return renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <UiLocaleProvider language="ko">
            <SidePanelPostSection
              title="참여 모집"
              page={page}
              scope={scope}
              showBadges
              href="/explore"
              linkLabel="더 보기"
            />
          </UiLocaleProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  } finally {
    client.clear();
  }
}
function page(role: 'bout' | 'mission' | 'signal'): HomePostsPage {
  return {
    items: [createPostCardFixture(role, 'NOTE')],
    nextCursor: null,
    fetchedAt: Date.now(),
    resources: {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
  };
}
test('empty sidebar sections omit the heading and trailing link together', () => {
  assert.equal(render(null), '');
  assert.equal(render({ ...page('bout'), items: [] }), '');
});
test('recruitment rows retain the shared role badges and do not show an internal author', () => {
  const data = page('bout');
  data.items[0].boutContext!.authorPresentation = 'NONE';
  data.items[0].author = { ...data.items[0].author!, displayName: 'InternalOperator' };
  const html = render(data);
  assert.match(html, /data-slot="post-bout-role-label"/);
  assert.match(html, /함께 알아보기/);
  assert.doesNotMatch(html, /InternalOperator|editor\.reward/);
});
test('sidebar rows omit submission deadlines for every post role', () => {
  for (const role of ['bout', 'mission', 'signal'] as const) {
    assert.doesNotMatch(render(page(role)), /제출 마감/);
  }
});
