import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { UiLocaleProvider } from '~/lib/i18n';
import { usePostTranslationView } from '~/stores/use-post-translation-view';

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
const render = (
  item: SafePost,
  resources?: PostArticleItemProps['resources'],
  language = 'en',
) =>
  renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>
        <PostArticleItem post={item} language={language} resources={resources} />
      </MemoryRouter>
    </UiLocaleProvider>,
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
  assert.match(html, /<h2[^>]*text-lg[^>]*>Article heading<\/h2>/);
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

it('shows six preview lines with the standard article heading and bottom author', () => {
  const html = render({ ...post, thumbnailFile: null, thumbnailFileId: null });
  assert.match(html, /<h2[^>]*text-\[21px\][^>]*>Article heading<\/h2>/);
  assert.match(html, /<p[^>]*line-clamp-6[^>]*>Preview description<\/p>/);
  assert.ok(
    html.indexOf('Preview description') < html.indexOf('data-slot="post-item-header"'),
  );
  assert.doesNotMatch(
    html,
    /post-article-lead|post-bout-badges|Full document is not a card preview/,
  );
});

it('emphasizes a titleless localized opening once, with its language and original-view control preserved', (t) => {
  const item = {
    ...post,
    thumbnailFile: null,
    thumbnailFileId: null,
    title: null,
    lang: 'EN',
    previewText: 'Everyone talks about AI. Who benefits?',
    i18n: { previewText: { ko: '모두가 AI를 이야기합니다. 누구에게 도움이 될까요?' } },
  } as SafePost;
  const html = render(item, undefined, 'ko');
  assert.match(
    html,
    /data-slot="post-article-lead" lang="ko"[^>]*>모두가 AI를 이야기합니다\.<\/p>/,
  );
  assert.match(html, /<p[^>]*line-clamp-6[^>]*>누구에게 도움이 될까요\?<\/p>/);
  // The link's accessible name also contains the complete preview; visible prose is not repeated.
  const visible = html.replace(/<[^>]*>/g, '');
  assert.equal(visible.split('모두가 AI를 이야기합니다.').length - 1, 1);
  assert.doesNotMatch(html, /<h2|post-bout-badges/);
  assert.ok(
    html.indexOf('누구에게 도움이 될까요?</p>') < html.indexOf('post-translation-notice'),
  );
  const beforeNotice = html.slice(0, html.indexOf('data-slot="post-translation-notice"'));
  assert.equal(
    (beforeNotice.match(/<a\s/g) ?? []).length,
    (beforeNotice.match(/<\/a>/g) ?? []).length,
  );

  const originals = usePostTranslationView.getInitialState().originals;
  const key = JSON.stringify([item.id, 'ko']);
  const wasOriginal = originals.has(key);
  originals.add(key);
  t.after(() => {
    if (!wasOriginal) originals.delete(key);
  });
  const original = render(item, undefined, 'ko');
  assert.match(
    original,
    /data-slot="post-article-lead" lang="en"[^>]*>Everyone talks about AI\.<\/p>/,
  );
  assert.doesNotMatch(original, /모두가 AI를 이야기합니다/);
});

it('keeps short titleless content intact and does not add an empty remainder', () => {
  const html = render({
    ...post,
    title: null,
    previewText: 'Just a thought',
    thumbnailFile: null,
    thumbnailFileId: null,
  });
  assert.match(
    html,
    /data-slot="post-article-lead"[^>]*line-clamp-6[^>]*>Just a thought<\/p>/,
  );
  assert.doesNotMatch(html, /text-foreground\/75|<h2/);
});

it('keeps titleless thumbnail cards in their existing compact presentation', () => {
  const html = render({
    ...post,
    title: null,
    previewText: 'The first sentence. The next sentence.',
  });
  assert.match(
    html,
    /<p[^>]*line-clamp-3[^>]*>The first sentence\. The next sentence\.<\/p>/,
  );
  assert.doesNotMatch(html, /post-article-lead|line-clamp-6/);
});

it('keeps a Signal article badge below its thumbnail and places its author above the Mission quote and actions', () => {
  const html = render({
    ...post,
    publishedAt: '2026-10-11T03:00:00Z',
    boutContext: {
      role: 'SIGNAL',
      authorPresentation: 'NONE',
      publicationOrigin: 'PLATFORM_PREPARED',
      topic: { id: 'bout', title: 'Parent Bout', summary: null, post: null },
      mission: {
        id: 'mission',
        title: 'Record your findings',
        description: 'Compare the two screens',
        post: { id: 'mission-post', title: 'Record your findings', lang: 'en' },
      },
      quote: {
        kind: 'MISSION',
        id: 'mission-post',
        title: 'Record your findings',
        previewText: 'Compare the two screens',
        lang: 'en',
        publishedAt: null,
        author: null,
        thumbnail: null,
        publicationOrigin: 'PLATFORM_PREPARED',
      },
      season: null,
      round: null,
      signalCount: null,
      evidenceCount: null,
      contributionDelta: null,
      references: [],
    },
  });
  const positions = [
    '/cover.jpg',
    'data-slot="post-bout-badges"',
    'Article heading</h2>',
    'Preview description',
    'data-slot="post-item-header"',
    'Writer',
    'More post options',
    'data-slot="post-bout-quote"',
    'Record your findings',
    'Post activity',
  ].map((text) => html.indexOf(text));
  assert.ok(
    positions.every(
      (position, index) => position >= 0 && (!index || position > positions[index - 1]),
    ),
  );
  assert.equal((html.match(/data-slot="post-item-header"/g) ?? []).length, 1);
  assert.match(html, /data-author-presentation="PROFILE"/);
  assert.match(html, /@writer/);
  assert.match(html, /href="\/posts\/mission-post"/);
  assert.match(html, /date[Tt]ime="2026-10-11T03:00:00Z"/);
  assert.doesNotMatch(html, /post-feed-header|Full document is not a card preview/);
  const afterQuote = html.slice(html.indexOf('data-slot="post-bout-quote"'));
  assert.doesNotMatch(afterQuote, /post-item-header|@writer|More post options/);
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

it('paid article navigation checks public translation coverage before linking a language version', () => {
  const premium = {
    ...post,
    lang: 'KO',
    accessMode: 'PREMIUM',
    i18n: {
      title: { en: 'Translated title' },
      previewText: { en: 'Translated preview' },
    },
  } as SafePost;
  assert.match(render(premium), /href="\/posts\/article-one\/en"/);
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
    /href="\/posts\/article-one"/,
    'publicly unlocked body prose needs its own complete translation',
  );
});

const localized = {
  ...post,
  lang: 'KO',
  accessMode: 'FREE',
  title: '원문 제목',
  previewText: '원문 미리보기',
  i18n: {
    title: { en: 'Translated title' },
    previewText: { en: 'Translated preview' },
  },
  document: {
    ...post.document,
    i18nByBlockId: { p: { content: { en: 'Translated article body' } } },
  },
} as unknown as SafePost;

it('article thumbnail and summary links use a complete translation for the UI language', () => {
  const html = render(localized);
  assert.equal((html.match(/href="\/posts\/article-one\/en"/g) ?? []).length, 2);
  assert.match(html, /Translated title<\/h2>/);
});

it('article navigation falls back to source for unavailable, partial and stale translations', () => {
  for (const [item, language] of [
    [localized, 'ja'],
    [localized, 'ko'],
    [{ ...localized, document: { ...localized.document, i18nByBlockId: {} } }, 'en'],
    [{ ...localized, lastEditedAt: '2026-10-07', lastLocalizedAt: '2026-10-06' }, 'en'],
  ] as const) {
    const html = render(item as SafePost, undefined, language);
    assert.equal((html.match(/href="\/posts\/article-one"/g) ?? []).length, 2);
    assert.doesNotMatch(html, /href="\/posts\/article-one\/(?:en|ja|ko)"/);
  }
});

it('article original-view preference changes its preview without changing translated detail links', (t) => {
  const key = JSON.stringify([localized.id, 'en']);
  const originals = usePostTranslationView.getInitialState().originals;
  const wasOriginal = originals.has(key);
  originals.add(key);
  t.after(() => {
    if (!wasOriginal) originals.delete(key);
  });
  const html = render(localized);
  assert.equal((html.match(/href="\/posts\/article-one\/en"/g) ?? []).length, 2);
  assert.match(html, /원문 제목<\/h2>/);
  assert.doesNotMatch(html, /Translated title<\/h2>|href="\/posts\/article-one"/);
});

it('uses one paywall for a locked whole-post article without the body preview or cover', () => {
  const premium = { ...post, accessMode: 'PREMIUM' } as SafePost;
  const resources = {
    lockedPaywallsByPostId: {
      [post.id]: {
        __post__: { id: 'gate', key: '__post__', postId: post.id, scope: 'POST' },
      },
    },
    paywallsByPostId: {},
  } as unknown as NonNullable<PostArticleItemProps['resources']>;
  const html = render(premium, resources);
  assert.equal((html.match(/data-slot="post-whole-paywall"/g) ?? []).length, 1);
  assert.match(html, /href="\/posts\/article-one"/);
  assert.match(html, /More post options/);
  assert.doesNotMatch(
    html,
    /\/cover.jpg|Article heading|Preview description|Full document/,
  );
});
