import assert from 'node:assert/strict';
import { it } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { UiLocaleProvider } from '~/lib/i18n';
import {
  createPostCardFixture,
  postStoryResources,
} from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { SidePanelAuthorsSection } from './side-panel-discovery';

function render(posts: SafePost[]) {
  const client = new QueryClient();
  const items = posts.map((post) => ({
    ...post,
    author: post.author
      ? { ...post.author, id: post.author.id ?? post.authorId! }
      : post.author,
  }));
  const markup = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <UiLocaleProvider language="ko">
        <MemoryRouter>
          <SidePanelAuthorsSection
            title="작성자"
            scope={{ viewerId: null, language: 'ko' }}
            page={{
              items,
              resources: postStoryResources,
              nextCursor: null,
              fetchedAt: 1,
            }}
          />
        </MemoryRouter>
      </UiLocaleProvider>
    </QueryClientProvider>,
  );
  client.clear();
  return markup;
}

it('omits official, promoted and unknown hidden speakers rather than exposing their account profiles', () => {
  for (const role of ['bout', 'mission'] as const) {
    for (const origin of ['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED'] as const)
      assert.equal(render([createPostCardFixture(role, 'NOTE', 'OPEN', origin)]), '');
    const fixture = createPostCardFixture(role, 'NOTE');
    assert.equal(
      render([
        {
          ...fixture,
          boutContext: { ...fixture.boutContext!, authorPresentation: 'UNKNOWN' },
        } as unknown as SafePost,
      ]),
      '',
    );
  }
});

it('keeps ordinary authors and Signal speakers while excluding a hidden row before author deduplication', () => {
  const hidden = createPostCardFixture('bout', 'NOTE', 'OPEN', 'PLATFORM_PREPARED');
  const personal = createPostCardFixture('standard', 'ARTICLE');
  const html = render([hidden, personal]);
  assert.ok(html.includes(`href="/@${personal.author!.handle}"`));
  assert.match(html, new RegExp(personal.title!));
  assert.doesNotMatch(html, new RegExp(hidden.title!));
  const signal = createPostCardFixture('signal', 'NOTE');
  assert.ok(render([signal]).includes(`href="/@${signal.author!.handle}"`));
});
