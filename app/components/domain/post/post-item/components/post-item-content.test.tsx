import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { PostItemContent } from '~/components/domain/post/post-item/components/post-item-content';
import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import { toPostDetailPage } from '~/lib/posts/post-detail';
import { PostTableOfContents } from '~/routes/pages/post/components/post-table-of-contents';

const post = {
  id: 'localized-post',
  type: 'ARTICLE',
  lang: 'ko',
  author: null,
  channel: null,
  publishedAt: null,
  previewText: '원문 미리보기',
  i18n: { title: { en: 'English title' }, previewText: { en: 'English preview' } },
  document: {
    structure: {
      version: 1,
      blocks: [
        {
          id: 'heading',
          type: 'heading',
          level: 2,
          anchorId: 'stable-anchor',
          content: [{ type: 'text', text: '원문 제목' }],
        },
        {
          id: 'body',
          type: 'paragraph',
          content: [{ type: 'text', text: '원문 본문', marks: { bold: true } }],
        },
        {
          id: 'missing',
          type: 'paragraph',
          content: [{ type: 'text', text: '번역 없는 문단' }],
        },
        {
          id: 'blank',
          type: 'paragraph',
          content: [{ type: 'text', text: '빈 번역의 원문' }],
        },
      ],
    },
    i18nByBlockId: {
      heading: { content: { en: 'English heading' } },
      body: { content: { en: 'English body' } },
      blank: { content: { en: '  ' } },
    },
  },
} as unknown as SafePost;
const resources: HomePostsResources = {
  filesById: {},
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
};
function render(
  item: SafePost,
  language: string,
  presentation: 'feed' | 'article' = 'article',
) {
  // Exercise the same detail DTO, body, and outline path as PostPage.
  const detailPost = toPostDetailPage({ post: item }, item.id).items[0];
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>
        <PostItemContent
          post={detailPost}
          language={language}
          presentation={presentation}
          resources={resources}
          refreshFiles={async () => {}}
          expanded
          onExpandedChange={() => {}}
        />
        <PostTableOfContents
          post={detailPost}
          language={language}
          contentRef={{ current: null }}
        />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}
it('uses the requested block translations in the detail body and outline on the first render', () => {
  const original = JSON.stringify(post);
  const html = render(post, 'en-US');
  assert.match(html, /English heading/);
  assert.equal((html.match(/English heading/g) ?? []).length, 2);
  assert.match(html, /English body/);
  assert.match(html, /<strong>/);
  assert.doesNotMatch(html, /원문 제목|원문 본문/);
  assert.match(html, /번역 없는 문단/);
  assert.match(html, /빈 번역의 원문/);
  assert.match(html, /id="stable-anchor"/);
  assert.match(html, /href="#stable-anchor"/);
  assert.equal(JSON.stringify(post), original);
});
it('shows original content for the original language or a language without translations', () => {
  for (const language of ['ko-KR', 'ja']) {
    const html = render(post, language);
    assert.match(html, /원문 제목/);
    assert.match(html, /원문 본문/);
    assert.doesNotMatch(html, /English heading|English body/);
  }
});
it('uses the same translated body in an expanded feed or comments surface', () => {
  const html = render({ ...post, type: 'NOTE' }, 'en', 'feed');
  assert.match(html, /English body/);
  assert.doesNotMatch(html, /원문 본문/);
});
it('localizes the preview fallback without shortening it when a document is unavailable', () => {
  const preview = 'English fallback '.repeat(20);
  const item = { ...post, document: null, i18n: { previewText: { en: preview } } };
  assert.ok(render(item, 'en').includes(preview.trim()));
  assert.match(render(item, 'ko'), /원문 미리보기/);
  assert.doesNotMatch(render(item, 'en'), /stable-anchor|원문 미리보기/);
});

it('places the translation notice above the body and omits it when no displayed field is translated', () => {
  const html = render(post, 'en');
  const notice = html.indexOf('data-slot="post-translation-notice"');
  assert.ok(notice >= 0 && notice < html.indexOf('English heading'));
  assert.match(html, /Translated from Korean/);
  assert.match(html, />View original<\/button>/);
  for (const language of ['ko', 'ja']) {
    assert.doesNotMatch(render(post, language), /data-slot="post-translation-notice"/);
  }
  const unrelated = {
    ...post,
    document: {
      ...post.document!,
      i18nByBlockId: {
        missingBlock: { content: { en: 'Not in the document' } },
        blank: { content: { en: '  ' } },
      },
    },
  } as SafePost;
  // Translated metadata is insufficient when the displayed document has no translation.
  assert.doesNotMatch(render(unrelated, 'en'), /data-slot="post-translation-notice"/);
});
