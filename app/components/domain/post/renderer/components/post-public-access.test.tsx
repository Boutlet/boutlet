import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { PostItemContent } from '~/components/domain/post/post-item/components/post-item-content';
import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';

const snapshotAt = Date.parse('2026-09-22T12:00:00Z');
const post = {
  id: 'premium',
  type: 'ARTICLE',
  accessMode: 'PREMIUM',
  lang: 'en',
  author: null,
  channel: null,
  previewText: 'Public teaser',
  document: {
    structure: {
      version: 1,
      blocks: [
        {
          id: 'body',
          type: 'paragraph',
          content: [{ type: 'text', text: 'Subscriber body' }],
        },
      ],
    },
  },
} as unknown as SafePost;
function render(item: SafePost, resources: Partial<HomePostsResources> = {}) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <MemoryRouter>
        <PostItemContent
          post={item}
          language="en"
          presentation="article"
          resources={{
            filesById: {},
            linkPreviewsById: {},
            codeHtmlsByPostId: {},
            paywallsByPostId: {},
            lockedPaywallsByPostId: {},
            ...resources,
          }}
          refreshFiles={async () => {}}
          expanded
          onExpandedChange={() => {}}
          seoSnapshotAt={snapshotAt}
        />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}
it('marks purchased premium body and hides the parent preview while locked', () => {
  const purchased = render(post, {
    paywallsByPostId: { premium: { whole: { postId: post.id, scope: 'POST' } } },
  } as unknown as HomePostsResources);
  assert.match(purchased, /class="post-paid-content">.*Subscriber body.*<\/section>/s);
  const locked = render(post);
  assert.doesNotMatch(locked, /Subscriber body|Public teaser/);
  assert.match(locked, /class="post-paid-content" data-slot="post-whole-paywall"/);
});
it('removes the premium marker at the same scheduled unlock snapshot as structured data', () => {
  const html = render(post, {
    paywallsByPostId: {
      premium: {
        whole: {
          postId: post.id,
          scope: 'POST',
          freeUnlockEnabled: true,
          freeUnlockAt: new Date(snapshotAt).toISOString(),
        },
      },
    },
  } as unknown as HomePostsResources);
  assert.match(html, /Subscriber body/);
  assert.doesNotMatch(html, /post-paid-content/);
});
it('marks block boundaries even while the lazy payment UI is still loading', () => {
  const item = {
    ...post,
    accessMode: 'BLOCK_PAYWALL',
    document: {
      structure: { version: 1, blocks: [{ id: 'locked', type: 'paywall', key: 'part' }] },
    },
  } as unknown as SafePost;
  const html = render(item);
  assert.match(html, /class="post-paid-block" data-paywall-key="part"/);
  assert.match(html, /Loading content/);
  assert.doesNotMatch(html, /class="post-paid-content"/);
  assert.doesNotMatch(
    render({ ...item, accessMode: 'PREMIUM' }),
    /class="post-paid-block"/,
  );
});
