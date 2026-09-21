import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';

import { PostArticleItem } from '../post-article-item';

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
const render = (item: SafePost) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <PostArticleItem post={item} language="en" />
    </MemoryRouter>,
  );

it('renders thumbnail, summary, author menu and reusable actions in order without the full document', () => {
  const html = render(post);
  const positions = [
    '/cover.jpg',
    'Article heading</h2>',
    'Preview description',
    'Writer',
    '포스트 더 보기',
    '포스트 활동',
  ].map((text) => html.indexOf(text));
  assert.ok(
    positions.every(
      (position, index) => position >= 0 && (!index || position > positions[index - 1]),
    ),
  );
  assert.match(html, /href="\/posts\/article-one"/);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /aria-label="댓글 4개"/);
  assert.match(html, /aria-label="조회수 640회"/);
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
  assert.match(html, /아티클 보기<\/h2>/);
  assert.match(html, /포스트 더 보기/);
  assert.match(html, /포스트 활동/);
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
  assert.match(html, /한국어에서 번역됨/);
  assert.match(html, />원본 보기<\/button>/);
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
