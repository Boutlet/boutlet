import assert from 'node:assert/strict';
import test from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import { postInlineSourceHash } from '~/common/utils/post-localization';

import { DEFAULT_SEO_IMAGE_URL } from './constants';
import {
  buildPostSeoData,
  getAvailablePostSeoLocales,
  type PostSeoData,
} from './post-seo';

function work(seo: PostSeoData) {
  return (seo.jsonLd?.['@graph'] as Record<string, unknown>[] | undefined)?.find(
    (node) => node['@type'] === 'Article' || node['@type'] === 'SocialMediaPosting',
  );
}

const publishedAt = '2026-09-20T01:02:03.000Z';
const updatedAt = '2026-09-21T04:05:06.000Z';
const post = {
  id: 'post/id',
  type: 'ARTICLE',
  status: 'PUBLISHED',
  accessMode: 'FREE',
  visibility: 'PUBLIC',
  lang: 'ko',
  i18n: {
    title: { en: 'English title' },
    previewText: { en: 'English description' },
  },
  title: '한국어 제목',
  previewText: '한국어 설명',
  thumbnailFileId: 'cover',
  thumbnailFile: null,
  categories: ['Research'],
  tags: ['AI', 'Web3', 'AI'],
  publishedAt,
  updatedAt,
  lastEditedAt: null,
  author: {
    id: 'author',
    handle: 'alice',
    displayName: 'Alice',
  },
  channel: {
    name: 'Research',
    visibility: 'PUBLIC',
  },
} as unknown as SafePost;

test('builds self-canonical localized metadata with public post image and article data', () => {
  const seo = buildPostSeoData({
    post,
    language: 'en-US',
    urlLanguage: 'en',
    filesById: {
      cover: {
        mimeType: 'image/jpeg',
        publicUrl: null,
        renderCache: {
          imageVariants: {
            xlarge: {
              url: 'https://cdn.boutlet.io/public/cover.jpg',
              width: 1200,
              height: 630,
              mimeType: 'image/jpeg',
            },
          },
        },
      },
    },
  });

  assert.deepEqual(getAvailablePostSeoLocales(post), ['ko', 'en']);
  assert.equal(seo.title, 'English title');
  assert.equal(seo.description, 'English description');
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/en');
  assert.equal(seo.ogLocale, 'en_US');
  assert.deepEqual(seo.ogAlternateLocales, ['ko_KR']);
  assert.deepEqual(seo.alternateUrls, [
    { hrefLang: 'x-default', href: 'https://www.boutlet.io/posts/post%2Fid' },
    {
      hrefLang: 'ko',
      href: 'https://www.boutlet.io/posts/post%2Fid/ko',
    },
    {
      hrefLang: 'en',
      href: 'https://www.boutlet.io/posts/post%2Fid/en',
    },
  ]);
  assert.deepEqual(seo.image, {
    url: 'https://cdn.boutlet.io/public/cover.jpg',
    alt: 'English title',
    type: 'image/jpeg',
    width: 1200,
    height: 630,
  });
  assert.deepEqual(seo.article, {
    author: 'https://www.boutlet.io/@alice',
    publishedTime: publishedAt,
    modifiedTime: publishedAt,
    section: 'Research',
    tags: ['AI', 'Web3'],
  });
  assert.equal(work(seo)?.['@type'], 'Article');
  assert.equal(work(seo)?.inLanguage, 'en');
  assert.deepEqual(work(seo)?.translationOfWork, {
    '@type': 'Article',
    '@id': 'https://www.boutlet.io/posts/post%2Fid/ko#post',
    url: 'https://www.boutlet.io/posts/post%2Fid/ko',
    inLanguage: 'ko',
  });
});

test('canonicalizes a missing translation to the neutral entry', () => {
  const seo = buildPostSeoData({
    post,
    language: 'ja',
    urlLanguage: 'ja',
  });

  assert.equal(seo.title, '한국어 제목');
  assert.equal(seo.description, '한국어 설명');
  assert.equal(seo.locale, 'ko');
  assert.equal(seo.ogLocale, 'ko_KR');
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.equal(
    seo.alternateUrls.some(({ hrefLang }) => hrefLang === 'ja'),
    false,
  );
});

test('uses Japanese channel i18n for localized article metadata', () => {
  const japanesePost = {
    ...post,
    i18n: {
      title: { ja: '日本語のタイトル' },
      previewText: { ja: '日本語の説明' },
    },
    channel: {
      ...post.channel,
      i18n: { name: { ja: 'リサーチ' } },
    },
  } as SafePost;
  const seo = buildPostSeoData({
    post: japanesePost,
    language: 'ja',
    urlLanguage: 'ja',
  });

  assert.equal(seo.article.section, 'リサーチ');
  assert.equal(seo.ogLocale, 'ja_JP');
  assert.equal(work(seo)?.articleSection, 'リサーチ');
});

test('keeps both neutral and explicit source self-canonicals with reciprocal alternatives', () => {
  const source = buildPostSeoData({
    post,
    language: 'ko',
    urlLanguage: 'ko',
  });
  const base = buildPostSeoData({
    post,
    language: 'ko',
  });

  assert.equal(source.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/ko');
  assert.equal(base.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.deepEqual(base.alternateUrls, [
    { hrefLang: 'x-default', href: 'https://www.boutlet.io/posts/post%2Fid' },
    {
      hrefLang: 'ko',
      href: 'https://www.boutlet.io/posts/post%2Fid/ko',
    },
    {
      hrefLang: 'en',
      href: 'https://www.boutlet.io/posts/post%2Fid/en',
    },
  ]);
  assert.equal(work(source)?.translationOfWork, undefined);
  assert.deepEqual(work(source)?.workTranslation, [
    {
      '@type': 'Article',
      '@id': 'https://www.boutlet.io/posts/post%2Fid/en#post',
      url: 'https://www.boutlet.io/posts/post%2Fid/en',
      inLanguage: 'en',
    },
  ]);
});

test('advertises a body-only locale when every publicly rendered prose field has a translation', () => {
  const bodyTranslated = {
    ...post,
    title: null,
    previewText: null,
    i18n: null,
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'body',
            type: 'paragraph',
            content: [{ type: 'text', text: '원문' }],
          },
        ],
      },
      i18nByBlockId: {
        body: {
          content: {
            ja: '本文の翻訳',
          },
        },
      },
    },
  } as unknown as SafePost;
  const seo = buildPostSeoData({
    post: bodyTranslated,
    language: 'ja',
    urlLanguage: 'ja',
  });

  assert.deepEqual(getAvailablePostSeoLocales(bodyTranslated), ['ko', 'ja']);
  assert.equal(seo.locale, 'ja');
  assert.equal(seo.ogLocale, 'ja_JP');
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/ja');
});

test('does not advertise restricted posts or expiring protected images', () => {
  const seo = buildPostSeoData({
    post: { ...post, visibility: 'PRIVATE' } as SafePost,
    language: 'en',
    urlLanguage: 'en',
    filesById: {
      cover: {
        mimeType: 'image/jpeg',
        publicUrl: 'https://cdn.boutlet.io/protected/cover.jpg?Expires=123&Signature=x',
        renderCache: null,
      },
    },
  });

  assert.equal(seo.robots, 'noindex,nofollow');
  assert.deepEqual(seo.alternateUrls, []);
  assert.deepEqual(seo.ogAlternateLocales, []);
  assert.equal(seo.image.url, DEFAULT_SEO_IMAGE_URL);
  assert.equal(seo.jsonLd, null);
});

const paragraph = (id: string, text: string) => ({
  id,
  type: 'paragraph',
  content: [{ type: 'text', text }],
});
const documentPost = (blocks: unknown[], overrides: Record<string, unknown> = {}) =>
  ({
    ...post,
    document: { structure: { version: 1, blocks }, i18nByBlockId: null },
    ...overrides,
  }) as unknown as SafePost;
const build = (
  item: SafePost,
  options: Partial<Parameters<typeof buildPostSeoData>[0]> = {},
) =>
  buildPostSeoData({
    post: item,
    language: 'ko',
    urlLanguage: 'ko',
    evaluatedAt: Date.parse('2026-09-22T00:00:00Z'),
    ...options,
  });

test('links distinct page, post, author and publisher entities without inventing a NOTE headline or cover', () => {
  const seo = build(
    documentPost([paragraph('body', '제목 없는 실제 본문')], {
      type: 'NOTE',
      title: null,
      previewText: '본문 미리보기',
      i18n: null,
      viewCount: 55,
      commentCount: 3,
      readCount: 17,
      reactionCount: 8,
    }),
  );
  const node = work(seo)!;
  assert.equal(node['@type'], 'SocialMediaPosting');
  assert.equal(node.headline, undefined);
  assert.equal(node.image, undefined);
  assert.equal(node.text, '제목 없는 실제 본문');
  assert.equal(node.commentCount, 3);
  assert.deepEqual(node.interactionStatistic, [
    {
      '@type': 'InteractionCounter',
      interactionType: { '@type': 'ViewAction' },
      userInteractionCount: 55,
    },
  ]);
  assert.deepEqual(node.mainEntityOfPage, { '@id': `${seo.canonicalUrl}#webpage` });
  assert.deepEqual(node.author, { '@id': 'https://www.boutlet.io/@alice#person' });
  assert.deepEqual(node.publisher, { '@id': 'https://www.boutlet.io/#organization' });
  const page = (seo.jsonLd!['@graph'] as Record<string, unknown>[]).find(
    (node) => node['@type'] === 'WebPage',
  )!;
  assert.deepEqual(page.mainEntity, { '@id': `${seo.canonicalUrl}#post` });
  assert.equal(JSON.stringify(seo.jsonLd).includes('readCount'), false);
  assert.equal(JSON.stringify(seo.jsonLd).includes('LikeAction'), false);
});

test('uses the full real headline and content-edit date, not shortened metadata or counter updates', () => {
  const title = 'A full article title '.repeat(6).trim();
  const seo = build({
    ...post,
    title,
    i18n: null,
    lastEditedAt: publishedAt,
    updatedAt,
  } as SafePost);
  assert.equal(seo.title.length, 60);
  assert.equal(work(seo)?.headline, title);
  assert.equal(work(seo)?.dateModified, publishedAt);
});

test('never serializes purchased premium content, private identity or payment resources', () => {
  const item = documentPost([paragraph('paid', 'PURCHASED SECRET')], {
    accessMode: 'PREMIUM',
    author: { ...post.author, email: 'PRIVATE_EMAIL' },
  });
  const resources = {
    premium: {
      scope: 'POST',
      freeUnlockEnabled: false,
      structure: { version: 1, blocks: [paragraph('paid', 'PURCHASED SECRET')] },
      accesses: [{ userId: 'BUYER_ID', purchase: { txHash: 'SECRET_TX' } }],
    },
  };
  const seo = build(item, { paywallsByKey: resources as never });
  assert.equal(work(seo)?.isAccessibleForFree, false);
  assert.equal(work(seo)?.articleBody, undefined);
  assert.deepEqual(work(seo)?.hasPart, [
    {
      '@type': 'WebPageElement',
      isAccessibleForFree: false,
      cssSelector: '.post-paid-content',
    },
  ]);
  for (const secret of ['PURCHASED SECRET', 'PRIVATE_EMAIL', 'BUYER_ID', 'SECRET_TX'])
    assert.equal(JSON.stringify(seo.jsonLd).includes(secret), false);
});

test('marks only paid blocks and includes only publicly rendered text and translations', () => {
  const item = documentPost(
    [paragraph('public', '공개 문단'), { id: 'pay', type: 'paywall', key: 'paid' }],
    {
      accessMode: 'BLOCK_PAYWALL',
      i18n: null,
      document: {
        structure: {
          version: 1,
          blocks: [
            paragraph('public', '공개 문단'),
            { id: 'pay', type: 'paywall', key: 'paid' },
          ],
        },
        i18nByBlockId: { secret: { content: { ja: 'PAID TRANSLATION' } } },
      },
    },
  );
  const resources = {
    paid: {
      scope: 'BLOCK',
      freeUnlockEnabled: true,
      freeUnlockAt: '2026-09-23T00:00:00Z',
      structure: { version: 1, blocks: [paragraph('secret', 'PAID BODY')] },
    },
  };
  const seo = build(item, { paywallsByKey: resources as never });
  assert.equal(work(seo)?.articleBody, '공개 문단');
  assert.equal(work(seo)?.isAccessibleForFree, false);
  assert.equal(JSON.stringify(seo.jsonLd).includes('PAID BODY'), false);
  assert.equal(
    seo.alternateUrls.some((entry) => entry.hrefLang === 'ja'),
    false,
  );
  assert.deepEqual(work(seo)?.hasPart, [
    {
      '@type': 'WebPageElement',
      isAccessibleForFree: false,
      cssSelector: '.post-paid-block',
    },
  ]);
  const unlocked = build(item, {
    paywallsByKey: resources as never,
    evaluatedAt: Date.parse('2026-09-23T00:00:00Z'),
  });
  assert.equal(work(unlocked)?.isAccessibleForFree, true);
  assert.equal(work(unlocked)?.hasPart, undefined);
  assert.equal(work(unlocked)?.articleBody, '공개 문단\n\nPAID BODY');
});

test('free-unlocked PREMIUM content has public body without paid markers', () => {
  const item = documentPost([paragraph('body', '이제 공개된 본문')], {
    accessMode: 'PREMIUM',
  });
  const seo = build(item, {
    paywallsByKey: {
      premium: {
        scope: 'POST',
        freeUnlockEnabled: true,
        freeUnlockAt: '2026-09-21T00:00:00Z',
      },
    } as never,
  });
  assert.equal(work(seo)?.isAccessibleForFree, true);
  assert.equal(work(seo)?.articleBody, '이제 공개된 본문');
  assert.equal(work(seo)?.hasPart, undefined);
});

test('partial or unchecked translations do not create independent language variants', () => {
  const item = documentPost([], {
    document: {
      structure: {
        version: 1,
        blocks: [paragraph('a', '원문 하나'), paragraph('b', '원문 둘')],
      },
      i18nByBlockId: {
        a: { content: { en: 'Translated paragraph' } },
        b: { content: { en: { text: 'UNCHECKED RICH TRANSLATION' } } },
      },
    },
  });
  const seo = build(item, { language: 'en', urlLanguage: 'en' });
  assert.equal(work(seo)?.articleBody, '원문 하나\n\n원문 둘');
  assert.equal(work(seo)?.inLanguage, 'ko');
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.equal(
    seo.alternateUrls.some(({ hrefLang }) => hrefLang === 'en'),
    false,
  );
  assert.equal(JSON.stringify(seo.jsonLd).includes('UNCHECKED RICH'), false);
});

test('no content graph for unpublished, unlisted, followers-only, deleted or private-channel posts', () => {
  for (const overrides of [
    { status: 'DRAFT' },
    { visibility: 'UNLISTED' },
    { visibility: 'FOLLOWERS' },
    { deletedAt: publishedAt },
    { publishedAt: null },
    { channel: { ...post.channel, visibility: 'PRIVATE' } },
    { channel: { ...post.channel, status: 'SUSPENDED' } },
  ]) {
    const seo = build({ ...post, ...overrides } as SafePost);
    assert.equal(seo.jsonLd, null);
    assert.deepEqual(seo.alternateUrls, []);
    assert.match(seo.robots, /^noindex/);
  }
});

test('unsupported post types keep a WebPage instead of pretending to be a social post', () => {
  const seo = build({ ...post, type: 'REPOST' } as SafePost);
  assert.ok(seo.jsonLd);
  assert.equal(work(seo), undefined);
});

test('preserves the real Spanish source route and links its complete English translation', () => {
  const seo = build(
    documentPost([paragraph('body', 'Texto original')], {
      lang: 'es',
      i18n: null,
      title: 'Título',
      previewText: 'Descripción',
    }),
    { language: 'es', urlLanguage: 'es' },
  );
  assert.equal(work(seo)?.inLanguage, 'es');
  const translated = build({ ...post, lang: 'es' } as unknown as SafePost, {
    language: 'en',
    urlLanguage: 'en',
  });
  assert.deepEqual(work(translated)?.translationOfWork, {
    '@type': 'Article',
    '@id': 'https://www.boutlet.io/posts/post%2Fid/es#post',
    url: 'https://www.boutlet.io/posts/post%2Fid/es',
    inLanguage: 'es',
  });
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/es');
  assert.equal(
    seo.alternateUrls.some(({ hrefLang }) => hrefLang === 'es'),
    true,
  );
  assert.equal(work(translated)?.workTranslation, undefined);
});

test('rich-only complete translations populate localized canonical, metadata and JSON-LD on the first render', () => {
  const body = paragraph('body', '원문 본문');
  const item = documentPost([body], {
    document: {
      structure: { version: 1, blocks: [body] },
      i18nByBlockId: {
        body: {
          '$inline:content': {
            en: {
              version: 1,
              sourceHash: postInlineSourceHash(body.content),
              nodes: [{ type: 'text', text: 'Rich English body' }],
            },
          },
        },
      },
    },
  });
  const seo = build(item, { language: 'ko', urlLanguage: 'en' });
  assert.equal(seo.locale, 'en');
  assert.equal(seo.title, 'English title');
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/en');
  assert.equal(work(seo)?.articleBody, 'Rich English body');
  assert.equal(work(seo)?.inLanguage, 'en');
});

test('unknown original language never acquires a fake en hreflang or graph language', () => {
  const seo = build(
    { ...post, lang: 'UNKNOWN', i18n: null, document: null } as unknown as SafePost,
    { language: 'en', urlLanguage: undefined },
  );
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.deepEqual(
    seo.alternateUrls.map(({ hrefLang }) => hrefLang),
    ['x-default'],
  );
  assert.equal(work(seo)?.inLanguage, undefined);
  const page = (seo.jsonLd?.['@graph'] as Record<string, unknown>[]).find(
    (node) => node['@type'] === 'WebPage',
  )!;
  assert.equal(page.inLanguage, undefined);
});

test('author and channel public-indexability metadata can disable search exposure without denying a view', () => {
  const seo = buildPostSeoData({
    post: { ...post, publicIndexable: false } as SafePost,
    language: 'en',
    urlLanguage: 'en',
  });
  assert.equal(seo.robots, 'noindex,nofollow');
  assert.equal(seo.jsonLd, null);
  assert.deepEqual(seo.alternateUrls, []);
});

test('hidden carousel captions never create translated content notices or public article text', () => {
  const item = {
    ...post,
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'gallery',
            type: 'imageCarousel',
            items: [
              {
                id: 'one',
                fileId: 'file',
                caption: [{ type: 'text', text: 'Hidden source caption' }],
              },
            ],
          },
        ],
      },
      i18nByBlockId: {
        gallery: { 'item:one:caption': { en: 'Hidden translated caption' } },
      },
    },
  } as unknown as SafePost;
  const seo = buildPostSeoData({
    post: item,
    language: 'en',
    urlLanguage: 'en',
  });
  assert.equal(seo.locale, 'en');
  assert.equal(work(seo)?.articleBody, undefined);
  assert.doesNotMatch(JSON.stringify(seo.jsonLd), /Hidden (source|translated) caption/);
});

test('removed source metadata cannot reappear from dangling translated metadata', () => {
  const item = {
    ...post,
    title: null,
    previewText: null,
    document: {
      structure: {
        version: 1,
        blocks: [
          { id: 'body', type: 'paragraph', content: [{ type: 'text', text: '본문' }] },
        ],
      },
      i18nByBlockId: { body: { content: { en: 'English body' } } },
    },
  } as unknown as SafePost;
  const seo = buildPostSeoData({
    post: item,
    language: 'en',
    urlLanguage: 'en',
  });
  assert.equal(seo.locale, 'en');
  assert.equal(seo.title, 'A post by Alice');
  assert.equal(work(seo)?.headline, undefined);
  assert.doesNotMatch(JSON.stringify(seo.jsonLd), /English title|English description/);
});

test('unlisted posts retain noindex,follow even when omitted from the public sitemap', () => {
  const seo = buildPostSeoData({
    post: { ...post, visibility: 'UNLISTED', publicIndexable: false } as SafePost,
    language: 'en',
    urlLanguage: 'en',
  });
  assert.equal(seo.robots, 'noindex,follow');
  assert.equal(seo.jsonLd, null);
  assert.deepEqual(seo.alternateUrls, []);
});

test('publicly unlocked BLOCK content uses its own validated translation map with legacy document fallback', () => {
  const publicBlock = paragraph('public', '공개 본문');
  const unlockedBlock = paragraph('unlocked', '이제 공개된 원문');
  const own = {
    unlocked: {
      '$inline:content': {
        en: {
          version: 1,
          sourceHash: postInlineSourceHash(unlockedBlock.content),
          nodes: [{ type: 'text', text: 'Publicly unlocked English body' }],
        },
      },
    },
  };
  const item = documentPost([publicBlock, { id: 'gate', type: 'paywall', key: 'open' }], {
    accessMode: 'BLOCK_PAYWALL',
    document: {
      structure: {
        version: 1,
        blocks: [publicBlock, { id: 'gate', type: 'paywall', key: 'open' }],
      },
      i18nByBlockId: {
        public: { content: { en: 'English public body' } },
        unlocked: { content: { en: 'Legacy English body' } },
      },
    },
  });
  const gate = {
    scope: 'BLOCK',
    freeUnlockEnabled: true,
    freeUnlockAt: '2026-09-21T00:00:00Z',
    structure: { version: 1, blocks: [unlockedBlock] },
    i18nByBlockId: own,
  };
  const seo = build(item, {
    language: 'en',
    urlLanguage: 'en',
    paywallsByKey: { open: gate } as never,
  });
  assert.equal(seo.locale, 'en');
  assert.equal(
    work(seo)?.articleBody,
    'English public body\n\nPublicly unlocked English body',
  );
  assert.equal(work(seo)?.inLanguage, 'en');
  assert.doesNotMatch(JSON.stringify(seo.jsonLd), /이제 공개된 원문|Legacy English body/);
  const legacy = build(item, {
    language: 'en',
    urlLanguage: 'en',
    paywallsByKey: { open: { ...gate, i18nByBlockId: null } } as never,
  });
  assert.equal(work(legacy)?.articleBody, 'English public body\n\nLegacy English body');
});

test('an untitled translated content URL keeps the same fallback metadata across UI languages', () => {
  const item = documentPost([paragraph('body', '원문 본문')], {
    title: null,
    previewText: null,
    document: {
      structure: { version: 1, blocks: [paragraph('body', '원문 본문')] },
      i18nByBlockId: { body: { content: { en: 'English body' } } },
    },
  });
  const englishUi = build(item, { language: 'en', urlLanguage: 'en' });
  const koreanUi = build(item, { language: 'ko', urlLanguage: 'en' });
  assert.equal(englishUi.title, 'A post by Alice');
  assert.equal(koreanUi.title, englishUi.title);
  assert.equal(koreanUi.description, englishUi.description);
  assert.deepEqual(koreanUi.jsonLd, englishUi.jsonLd);
  assert.equal(work(koreanUi)?.articleBody, 'English body');
  assert.equal(work(koreanUi)?.inLanguage, 'en');
});

test('media-only posts have a single neutral canonical without invented language variants', () => {
  const item = documentPost(
    [
      { id: 'photo', type: 'image', fileId: 'photo', alt: 'photo.jpg' },
      { id: 'gallery', type: 'imageCarousel', items: [{ id: 'one', fileId: 'one' }] },
    ],
    { lang: 'EN', title: null, previewText: null, i18n: null },
  );
  const englishUi = build(item, { language: 'en', urlLanguage: undefined });
  const koreanUi = build(item, { language: 'ko', urlLanguage: undefined });
  assert.equal(englishUi.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.equal(koreanUi.canonicalUrl, englishUi.canonicalUrl);
  assert.equal(koreanUi.locale, 'und');
  assert.deepEqual(koreanUi.alternateUrls, []);
  assert.deepEqual(koreanUi.ogAlternateLocales, []);
  assert.deepEqual(getAvailablePostSeoLocales(item), []);
  assert.deepEqual(koreanUi.jsonLd, englishUi.jsonLd);
  assert.equal(work(koreanUi)?.inLanguage, undefined);
  assert.equal(work(koreanUi)?.translationOfWork, undefined);
  assert.equal(work(koreanUi)?.workTranslation, undefined);
  const page = (koreanUi.jsonLd?.['@graph'] as Record<string, unknown>[]).find(
    (node) => node['@type'] === 'WebPage',
  )!;
  assert.equal(page.inLanguage, undefined);
});

test('a locked body does not turn a post into neutral media-only content', () => {
  const item = documentPost(
    [
      { id: 'photo', type: 'image', fileId: 'photo' },
      { id: 'gate', type: 'paywall', key: 'locked' },
    ],
    {
      lang: 'EN',
      title: null,
      previewText: null,
      i18n: null,
      accessMode: 'BLOCK_PAYWALL',
    },
  );
  const seo = build(item, { language: 'ko', urlLanguage: 'en' });
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/en');
  assert.deepEqual(
    seo.alternateUrls.map(({ hrefLang }) => hrefLang),
    ['x-default', 'en'],
  );
});

test('base metadata and JSON-LD always describe original text regardless of UI preference', () => {
  const item = documentPost([paragraph('body', '원문 본문')], {
    document: {
      structure: { version: 1, blocks: [paragraph('body', '원문 본문')] },
      i18nByBlockId: { body: { content: { en: 'English body' } } },
    },
  });
  const original = build(item, { language: 'ko', urlLanguage: undefined });
  for (const language of ['en', 'ja', 'ko']) {
    const seo = build(item, { language, urlLanguage: undefined });
    assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
    assert.equal(seo.title, '한국어 제목');
    assert.equal(seo.description, '한국어 설명');
    assert.equal(seo.locale, 'ko');
    assert.equal(seo.ogLocale, 'ko_KR');
    assert.equal(work(seo)?.articleBody, '원문 본문');
    assert.equal(work(seo)?.inLanguage, 'ko');
    assert.equal(work(seo)?.translationOfWork, undefined);
    assert.deepEqual(seo.jsonLd, original.jsonLd);
  }
  const translated = build(item, { language: 'ko', urlLanguage: 'en' });
  assert.equal(translated.title, 'English title');
  assert.equal(work(translated)?.articleBody, 'English body');
  assert.equal(work(translated)?.inLanguage, 'en');
});

test('unknown-source base content stays original even with a complete English translation', () => {
  const item = documentPost([paragraph('body', '원문 본문')], {
    lang: 'UNKNOWN',
    document: {
      structure: { version: 1, blocks: [paragraph('body', '원문 본문')] },
      i18nByBlockId: { body: { content: { en: 'English body' } } },
    },
  });
  const seo = build(item, { language: 'en', urlLanguage: undefined });
  assert.equal(seo.title, '한국어 제목');
  assert.equal(seo.locale, 'und');
  assert.equal(work(seo)?.articleBody, '원문 본문');
  assert.equal(work(seo)?.inLanguage, undefined);
  assert.equal(work(seo)?.translationOfWork, undefined);
  const translated = build(item, { language: 'ko', urlLanguage: 'en' });
  assert.equal(work(translated)?.articleBody, 'English body');
});
