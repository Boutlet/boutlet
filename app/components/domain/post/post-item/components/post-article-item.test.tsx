import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';

import { PostArticleItem, type PostArticleItemProps } from '../post-article-item';

const post = {
  id: 'article-one',
  type: 'ARTICLE',
  authorId: 'author',
  title: 'Article heading',
  previewText: 'Article heading\nPreview description',
  i18n: null,
  thumbnailFileId: 'cover',
  thumbnailFile: { renderCache: { version: 1, preview: { url: '/cover.jpg' } } },
  author: {
    displayName: 'Writer',
    handle: 'writer',
    currentAvatar: {
      renderCache: {
        version: 1,
        derivatives: { md: { url: '/avatar-md.jpg' } },
        original: { url: '/avatar-original.jpg' },
      },
    },
  },
  channel: null,
  publishedAt: null,
  viewCount: 640,
  commentCount: 4,
  reactionCount: 28,
  bookmarkCount: 0,
  reactions: [],
  document: {
    structure: {
      version: 1,
      blocks: [
        {
          type: 'paragraph',
          id: 'p',
          content: [{ type: 'text', text: 'Full document is not a card preview' }],
        },
      ],
    },
  },
} as unknown as SafePost;
const render = (item: SafePost, resources?: PostArticleItemProps['resources']) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <PostArticleItem post={item} language="en" resources={resources} />
    </MemoryRouter>,
  );

it('renders thumbnail, summary, author menu and reusable actions in order without the full document', () => {
  const html = render(post);
  const positions = [
    '/cover.jpg',
    'Article heading</h2>',
    'Preview description',
    'Writer',
    'More post options',
    'Post activity',
  ].map((text) => html.indexOf(text));
  assert.ok(
    positions.every(
      (position, index) => position >= 0 && (!index || position > positions[index - 1]),
    ),
  );
  assert.match(html, /href="\/posts\/article-one"/);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /aria-label="Comments: 4"/);
  assert.match(html, /aria-label="Views: 640"/);
  assert.doesNotMatch(html, /Full document is not a card preview|펼치기/);
  // The author uses the shared avatar header; its lazy primitive mounts the image client-side.
  assert.match(html, /@writer/);
});

it('keeps article cards usable without a thumbnail or text metadata', () => {
  const html = render({
    ...post,
    thumbnailFile: null,
    thumbnailFileId: null,
    title: null,
    previewText: null,
  });
  assert.doesNotMatch(html, /data-slot="lazy-image"/);
  assert.match(html, /Read article<\/h2>/);
  assert.match(html, /More post options/);
  assert.match(html, /Post activity/);
});

it('places the translation notice between the thumbnail and title with its button outside navigation links', () => {
  const html = render({
    ...post,
    lang: 'KO',
    title: '원문 제목',
    previewText: '원문 미리보기',
    i18n: {
      title: { en: 'Translated title' },
      previewText: { en: 'Translated preview' },
    },
  });
  const thumbnail = html.indexOf('data-slot="lazy-image"');
  const notice = html.indexOf('data-slot="post-translation-notice"');
  const title = html.indexOf('Translated title</h2>');
  assert.ok(thumbnail >= 0 && thumbnail < notice && notice < title);
  assert.match(html, /Translated from Korean/);
  assert.match(html, />View original<\/button>/);
  assert.doesNotMatch(html, /원문 제목|원문 미리보기/);
  const beforeNotice = html.slice(0, notice);
  assert.equal(
    (beforeNotice.match(/<a\s/g) ?? []).length,
    (beforeNotice.match(/<\/a>/g) ?? []).length,
  );
});

it('does not show translation controls for untranslated article previews', () => {
  assert.doesNotMatch(render(post), /data-slot="post-translation-notice"/);
  assert.doesNotMatch(
    render({ ...post, lang: 'KO', i18n: { title: { en: ' ' } } }),
    /data-slot="post-translation-notice"/,
  );
});

it('article navigation uses the complete paywall context and stays neutral when resources are absent', () => {
  const premium = {
    ...post,
    lang: 'KO',
    accessMode: 'PREMIUM',
    i18n: {
      title: { en: 'Translated title' },
      previewText: { en: 'Translated preview' },
    },
  } as SafePost;
  assert.match(render(premium), /href="\/posts\/article-one"/);
  const resources = {
    paywallsByPostId: {
      'article-one': {
        free: {
          scope: 'POST',
          freeUnlockEnabled: true,
          freeUnlockAt: '2000-01-01T00:00:00Z',
        },
      },
    },
    lockedPaywallsByPostId: {
      'article-one': { paid: { scope: 'POST', freeUnlockEnabled: false } },
    },
  } as unknown as NonNullable<PostArticleItemProps['resources']>;
  assert.match(render(premium, resources), /href="\/posts\/article-one\/en"/);
  assert.match(
    render(premium, { ...resources, lockedPaywallsByPostId: {} }),
    /href="\/posts\/article-one\/ko"/,
    'a fully unlocked premium body needs its own complete translation before navigation may use English',
  );
});
