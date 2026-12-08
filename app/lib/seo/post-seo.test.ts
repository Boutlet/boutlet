import assert from 'node:assert/strict';
import test from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import { postInlineSourceHash } from '~/common/utils/post-localization';
import { buildPostLocalizationSeoMetadata } from '~/common/utils/post-localization-seo';

import { DEFAULT_SEO_IMAGE_URL } from './constants';
import {
  buildPostSeoData,
  getAvailablePostSeoLocales,
  type PostSeoData,
} from './post-seo';

function work(seo: PostSeoData) {
  return (seo.jsonLd?.['@graph'] as Record<string, unknown>[] | undefined)?.find(
    (node) =>
      node['@type'] === 'Article' ||
      node['@type'] === 'SocialMediaPosting' ||
      node['@type'] === 'CreativeWork',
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
      href: 'https://www.boutlet.io/posts/post%2Fid',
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
    modifiedTime: undefined,
    section: 'Research',
    tags: ['AI', 'Web3'],
  });
  assert.equal(work(seo)?.['@type'], 'Article');
  assert.equal(work(seo)?.inLanguage, 'en');
  assert.deepEqual(work(seo)?.translationOfWork, {
    '@type': 'CreativeWork',
    '@id': 'https://www.boutlet.io/posts/post%2Fid#post',
    url: 'https://www.boutlet.io/posts/post%2Fid',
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

test('source aliases resolve to the original canonical and reciprocal alternatives point at canonical URLs', () => {
  const source = buildPostSeoData({
    post,
    language: 'ko',
    urlLanguage: 'ko',
  });
  const base = buildPostSeoData({
    post,
    language: 'ko',
  });

  assert.equal(source.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.equal(base.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.deepEqual(base.alternateUrls, [
    { hrefLang: 'x-default', href: 'https://www.boutlet.io/posts/post%2Fid' },
    {
      hrefLang: 'ko',
      href: 'https://www.boutlet.io/posts/post%2Fid',
    },
    {
      hrefLang: 'en',
      href: 'https://www.boutlet.io/posts/post%2Fid/en',
    },
  ]);
  assert.equal(work(source)?.translationOfWork, undefined);
  assert.deepEqual(work(source)?.workTranslation, [
    {
      '@type': 'CreativeWork',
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

test('a note needs public post content to use forum markup', () => {
  const note = documentPost([{ id: 'photo', type: 'image', fileId: 'photo' }], {
    type: 'NOTE',
    title: null,
    previewText: null,
    thumbnailFileId: 'photo',
  });
  const missingImage = build(note, { urlLanguage: undefined });
  assert.equal(work(missingImage)?.['@type'], 'CreativeWork');
  assert.equal(work(missingImage)?.image, undefined);
  assert.equal(work(missingImage)?.text, undefined);
  assert.equal(missingImage.robots, 'index,follow');

  const imageUrl = 'https://assets.example/public-photo.jpg';
  const publicImage = build(note, {
    urlLanguage: undefined,
    filesById: { photo: { publicUrl: imageUrl } },
  });
  assert.equal(work(publicImage)?.['@type'], 'SocialMediaPosting');
  assert.deepEqual(work(publicImage)?.image, [{ '@type': 'ImageObject', url: imageUrl }]);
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

test('a fully locked premium note keeps its Korean canonical and paid markup without a forum item', () => {
  const note = documentPost([paragraph('paid', 'PRIVATE_BODY')], {
    accessMode: 'PREMIUM',
    type: 'NOTE',
    lang: 'EN',
    title: 'Original title',
    previewText: 'PRIVATE_PREVIEW',
    i18n: { title: { ko: '한국어 제목' } },
  });
  const gate = {
    scope: 'POST',
    freeUnlockEnabled: false,
    description: 'Public teaser',
    publicI18n: { description: { ko: '공개 소개' } },
  };
  const guest = build(
    { ...note, document: null, previewText: null },
    { lockedPaywallsByKey: { whole: gate } as never },
  );
  const buyer = build(note, { paywallsByKey: { whole: gate } as never });
  assert.deepEqual(buyer, guest);
  assert.equal(guest.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/ko');
  assert.equal(guest.robots, 'index,follow');
  assert.equal(guest.description, '공개 소개');
  assert.equal(work(guest)?.['@type'], 'CreativeWork');
  assert.equal(work(guest)?.text, undefined);
  assert.equal(work(guest)?.image, undefined);
  assert.equal(work(guest)?.video, undefined);
  assert.equal(work(guest)?.isAccessibleForFree, false);
  assert.deepEqual(work(guest)?.hasPart, [
    {
      '@type': 'WebPageElement',
      isAccessibleForFree: false,
      cssSelector: '.post-paid-content',
    },
  ]);
  assert.doesNotMatch(JSON.stringify(guest), /SocialMediaPosting|PRIVATE_/);

  const unlocked = build(note, {
    urlLanguage: undefined,
    paywallsByKey: {
      whole: {
        ...gate,
        freeUnlockEnabled: true,
        freeUnlockAt: '2026-09-21T00:00:00Z',
      },
    } as never,
  });
  assert.equal(work(unlocked)?.['@type'], 'SocialMediaPosting');
  assert.equal(work(unlocked)?.isAccessibleForFree, true);
  assert.equal(work(unlocked)?.text, 'PRIVATE_BODY');
});

test('locked whole-post SEO uses the public card, independent of the viewer’s purchase', () => {
  const item = documentPost([paragraph('paid', 'PRIVATE_BODY')], {
    accessMode: 'PREMIUM',
    type: 'NOTE',
    previewText: 'PRIVATE_PREVIEW',
    i18n: { title: { en: 'English title' }, previewText: { en: 'PRIVATE_TRANSLATION' } },
    thumbnailFileId: 'private-cover',
    thumbnailFile: {
      renderCache: { original: { url: 'https://assets.example/private-cover' } },
    },
  });
  const gate = {
    scope: 'POST',
    description: '공개 소개',
    publicI18n: { description: { en: 'Public teaser' } },
    thumbnailFileId: 'public-cover',
    freeUnlockEnabled: false,
  };
  const options = {
    urlLanguage: 'en',
    filesById: { 'public-cover': { publicUrl: 'https://assets.example/public-cover' } },
  };
  const guest = build(
    {
      ...item,
      document: null,
      previewText: null,
      thumbnailFile: null,
      thumbnailFileId: null,
    },
    { ...options, lockedPaywallsByKey: { whole: gate } as never },
  );
  const buyer = build(item, { ...options, paywallsByKey: { whole: gate } as never });
  assert.deepEqual(buyer, guest);
  assert.equal(guest.locale, 'en');
  assert.equal(guest.description, 'Public teaser');
  assert.equal(guest.image.url, 'https://assets.example/public-cover');
  assert.equal(work(guest)?.['@type'], 'CreativeWork');
  assert.doesNotMatch(JSON.stringify(guest), /PRIVATE_|private-cover/);
  const missingCard = build(item, options);
  assert.equal(missingCard.image.url, DEFAULT_SEO_IMAGE_URL);
  assert.doesNotMatch(JSON.stringify(missingCard), /PRIVATE_/);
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

test('keeps Spanish source metadata on the original canonical and links its complete English translation', () => {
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
    '@type': 'CreativeWork',
    '@id': 'https://www.boutlet.io/posts/post%2Fid#post',
    url: 'https://www.boutlet.io/posts/post%2Fid',
    inLanguage: 'es',
  });
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.equal(
    seo.alternateUrls.some(({ hrefLang }) => hrefLang === 'es'),
    false,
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
    [],
  );
  assert.equal(work(seo)?.inLanguage, undefined);
  assert.equal(seo.ogLocale, null);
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

test('publicly unlocked BLOCK content uses only its own validated translation map', () => {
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
  const untranslated = build(item, {
    language: 'en',
    urlLanguage: 'en',
    paywallsByKey: { open: { ...gate, i18nByBlockId: null } } as never,
  });
  assert.equal(untranslated.locale, 'ko');
  assert.equal(work(untranslated)?.articleBody, '공개 본문\n\n이제 공개된 원문');
  assert.doesNotMatch(JSON.stringify(untranslated.jsonLd), /Legacy English body/);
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
  assert.equal(koreanUi.ogLocale, null);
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
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  assert.equal(seo.locale, 'en');
  assert.deepEqual(
    seo.alternateUrls.map(({ hrefLang }) => hrefLang),
    [],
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
  assert.equal(work(seo)?.workTranslation, undefined);
  assert.equal(seo.ogLocale, null);
  assert.deepEqual(seo.alternateUrls, [
    { hrefLang: 'x-default', href: 'https://www.boutlet.io/posts/post%2Fid' },
    { hrefLang: 'en', href: 'https://www.boutlet.io/posts/post%2Fid/en' },
  ]);
  const translated = build(item, { language: 'ko', urlLanguage: 'en' });
  assert.equal(work(translated)?.articleBody, 'English body');
  assert.equal(work(translated)?.inLanguage, 'en');
  assert.equal(work(translated)?.translationOfWork, undefined);
  assert.equal(work(translated)?.workTranslation, undefined);
});

const publicQuote = (overrides: Record<string, unknown> = {}) => ({
  id: 'source/id',
  kind: 'POST',
  accessStatus: 'AVAILABLE',
  authorPresentation: 'PROFILE',
  title: 'Quoted source title',
  previewText: 'Quoted source preview',
  lang: 'en',
  publishedAt,
  author: { displayName: 'Source author', handle: 'source_author' },
  thumbnail: { url: 'https://cdn.boutlet.io/public/source.jpg' },
  seo: {
    publicIndexable: true,
    type: 'ARTICLE',
    canonicalUrl: 'https://www.boutlet.io/posts/source%2Fid',
  },
  ...overrides,
});

const sourceReference = {
  '@type': 'WebPage',
  '@id': 'https://www.boutlet.io/posts/source%2Fid#webpage',
  url: 'https://www.boutlet.io/posts/source%2Fid',
};

test('social quotes link a shallow public source without borrowing its text, author or image', () => {
  const seo = build(
    documentPost([paragraph('body', 'My own response')], {
      type: 'NOTE',
      originalPostId: 'source/id',
      quote: publicQuote(),
    }),
  );
  const node = work(seo)!;
  assert.equal(node['@type'], 'SocialMediaPosting');
  assert.deepEqual(node.sharedContent, sourceReference);
  assert.equal(node.citation, undefined);
  assert.equal(node.about, undefined);
  assert.equal(node.text, 'My own response');
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
  for (const value of [
    'Quoted source title',
    'Quoted source preview',
    'Source author',
    'source_author',
    'https://cdn.boutlet.io/public/source.jpg',
  ])
    assert.equal(JSON.stringify(seo.jsonLd).includes(value), false);
});

test('articles use citation for both article and note sources, preserving their own canonical and body', () => {
  for (const type of ['ARTICLE', 'NOTE']) {
    const seo = build(
      documentPost([paragraph('body', 'My article body')], {
        quote: publicQuote({ seo: { ...publicQuote().seo, type } }),
      }),
    );
    const node = work(seo)!;
    assert.deepEqual(node.citation, sourceReference);
    assert.equal(node.sharedContent, undefined);
    assert.equal(node.articleBody, 'My article body');
    assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid');
    assert.equal(node.url, seo.canonicalUrl);
  }
});

test('viewer-only, unavailable, old, malformed and self quotes never create public relationships', () => {
  for (const quote of [
    publicQuote({ seo: undefined }),
    publicQuote({ seo: null }),
    publicQuote({ seo: { ...publicQuote().seo, publicIndexable: false } }),
    publicQuote({ accessStatus: 'UNAVAILABLE' }),
    publicQuote({ id: post.id }),
    publicQuote({ id: null }),
    publicQuote({ seo: { ...publicQuote().seo, type: 'REPOST' } }),
    publicQuote({
      seo: { ...publicQuote().seo, canonicalUrl: 'https://example.com/posts/source' },
    }),
    publicQuote({
      seo: {
        ...publicQuote().seo,
        canonicalUrl: 'https://www.boutlet.io/posts/someone-else',
      },
    }),
    publicQuote({
      seo: {
        ...publicQuote().seo,
        canonicalUrl: 'https://www.boutlet.io/posts/source%2Fid/en',
      },
    }),
  ]) {
    const node = work(build(documentPost([], { quote })))!;
    assert.equal(node.citation, undefined);
    assert.equal(node.sharedContent, undefined);
    assert.equal(node.about, undefined);
  }
});

test('hidden Bout and Mission speakers stay hidden in metadata, fallback titles and the graph', () => {
  for (const role of ['BOUT', 'MISSION']) {
    for (const publicationOrigin of ['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED']) {
      const seo = build(
        documentPost([paragraph('body', 'Platform-prepared public content')], {
          type: 'NOTE',
          title: null,
          previewText: null,
          i18n: null,
          author: { ...post.author, displayName: 'INTERNAL_OPERATOR' },
          boutContext: {
            role,
            publicationOrigin,
            // Provenance wins even if a stale response retains PROFILE.
            authorPresentation: 'PROFILE',
          },
        }),
      );
      assert.equal(work(seo)?.['@type'], 'CreativeWork');
      assert.equal(work(seo)?.author, undefined);
      assert.equal(seo.article.author, undefined);
      assert.doesNotMatch(JSON.stringify(seo), /INTERNAL_OPERATOR|@alice|#person/);
      assert.equal(
        (seo.jsonLd!['@graph'] as Record<string, unknown>[]).some(
          (node) => node['@type'] === 'Person',
        ),
        false,
      );
      assert.equal(seo.title, role === 'MISSION' ? '참여 요청' : '함께 알아보기');
      assert.equal(work(seo)?.headline, undefined);
    }
  }
});

test('a hidden-speaker article remains an Article and a hidden NOTE cites rather than impersonates a social author', () => {
  for (const type of ['ARTICLE', 'NOTE']) {
    const seo = build(
      documentPost([paragraph('body', 'Own content')], {
        type,
        quote: publicQuote(),
        boutContext: {
          role: 'BOUT',
          publicationOrigin: 'PLATFORM_PREPARED',
          authorPresentation: 'NONE',
        },
      }),
    );
    assert.equal(work(seo)?.['@type'], type === 'ARTICLE' ? 'Article' : 'CreativeWork');
    assert.deepEqual(work(seo)?.citation, sourceReference);
    assert.equal(work(seo)?.sharedContent, undefined);
    assert.equal(work(seo)?.author, undefined);
    assert.equal(seo.article.author, undefined);
  }
});

test('user-created Bout/Mission and Signal keep their actual public author', () => {
  for (const role of ['BOUT', 'MISSION', 'SIGNAL']) {
    const seo = build(
      documentPost([paragraph('body', 'User content')], {
        type: 'NOTE',
        boutContext: {
          role,
          publicationOrigin: role === 'SIGNAL' ? 'PLATFORM_PREPARED' : 'USER_CREATED',
          authorPresentation: role === 'SIGNAL' ? 'NONE' : 'PROFILE',
        },
      }),
    );
    assert.equal(work(seo)?.['@type'], 'SocialMediaPosting');
    assert.deepEqual(work(seo)?.author, {
      '@id': 'https://www.boutlet.io/@alice#person',
    });
    assert.equal(seo.article.author, 'https://www.boutlet.io/@alice');
  }
});

test('only a verified public domain parent adds context, never an unrelated quote or recursive tree', () => {
  const topic = { post: { id: 'source/id' } };
  const mission = { post: { id: 'source/id' } };
  for (const [context, kind, expectedParent] of [
    [{ role: 'MISSION', topic }, 'BOUT', true],
    [{ role: 'SIGNAL', topic, mission }, 'MISSION', true],
    [{ role: 'SIGNAL', topic, mission: null }, 'BOUT', true],
    [{ role: 'MISSION', topic }, 'POST', false],
    [{ role: 'BOUT', topic }, 'BOUT', false],
    [{ role: 'MISSION', topic: { post: { id: 'other' } } }, 'BOUT', false],
    [{ role: 'SIGNAL', topic, mission }, 'BOUT', false],
  ] as const) {
    const seo = build(
      documentPost([paragraph('body', 'Own content')], {
        quote: publicQuote({ kind }),
        boutContext: context,
      }),
    );
    assert.deepEqual(work(seo)?.citation, sourceReference);
    assert.deepEqual(work(seo)?.about, expectedParent ? sourceReference : undefined);
    assert.equal(work(seo)?.isBasedOn, undefined);
    assert.equal(work(seo)?.hasPart, undefined);
  }
});

test('an explicit unavailable quote suppresses legacy public parent fallback', () => {
  const seo = build(
    documentPost([], {
      originalPostId: 'private',
      quote: publicQuote({ id: 'private', accessStatus: 'UNAVAILABLE', seo: undefined }),
      boutContext: {
        role: 'MISSION',
        topic: { post: { id: 'source/id' } },
        quote: publicQuote({ kind: 'BOUT' }),
      },
    }),
  );
  assert.equal(work(seo)?.citation, undefined);
  assert.equal(work(seo)?.about, undefined);
  assert.doesNotMatch(JSON.stringify(seo.jsonLd), /source%2Fid|\/posts\/private/);
});

test('null or mismatched explicit quote metadata cannot revive another source from context', () => {
  for (const overrides of [
    { quote: null },
    { originalPostId: 'different-source', quote: publicQuote({ kind: 'BOUT' }) },
  ]) {
    const seo = build(
      documentPost([], {
        boutContext: {
          role: 'MISSION',
          topic: { post: { id: 'source/id' } },
          quote: publicQuote({ kind: 'BOUT' }),
        },
        ...overrides,
      }),
    );
    assert.equal(work(seo)?.citation, undefined);
    assert.equal(work(seo)?.about, undefined);
  }
});

test('a safe hydrated context quote works without turning legacy summaries into public source evidence', () => {
  const context = {
    role: 'SIGNAL',
    topic: { post: { id: 'source/id' } },
    mission: null,
  };
  const hydrated = build(
    documentPost([], {
      boutContext: { ...context, quote: publicQuote({ kind: 'BOUT' }) },
    }),
  );
  assert.deepEqual(work(hydrated)?.citation, sourceReference);
  assert.deepEqual(work(hydrated)?.about, sourceReference);
  const legacy = build(documentPost([], { boutContext: context }));
  assert.equal(work(legacy)?.citation, undefined);
  assert.equal(work(legacy)?.about, undefined);
});

test('public premium quote references never copy a teaser or purchased source content into the graph', () => {
  const seo = build(
    documentPost([paragraph('body', 'Own response')], {
      quote: publicQuote({
        title: 'Public premium title',
        previewText: 'Public premium teaser',
        document: {
          structure: { blocks: [paragraph('paid', 'PURCHASED SOURCE SECRET')] },
        },
        paywalls: [{ body: 'PAID SOURCE BODY' }],
      }),
    }),
  );
  assert.deepEqual(work(seo)?.citation, sourceReference);
  assert.equal(work(seo)?.articleBody, 'Own response');
  assert.equal(work(seo)?.isAccessibleForFree, true);
  assert.equal(work(seo)?.hasPart, undefined);
  assert.doesNotMatch(
    JSON.stringify(seo.jsonLd),
    /Public premium|PURCHASED SOURCE SECRET|PAID SOURCE BODY/,
  );
});

test('legacy translated metadata omits an unproven modified date while the source keeps its content-edit date', () => {
  const editedAt = '2026-09-23T04:05:06.000Z';
  const item = { ...post, lastEditedAt: editedAt, lastLocalizedAt: editedAt } as SafePost;
  const source = buildPostSeoData({ post: item, language: 'en' });
  const translated = buildPostSeoData({ post: item, language: 'ko', urlLanguage: 'en' });
  assert.equal(source.article.modifiedTime, editedAt);
  assert.equal(work(source)?.dateModified, editedAt);
  assert.equal(translated.article.modifiedTime, undefined);
  assert.equal(work(translated)?.dateModified, undefined);
  assert.equal(work(translated)?.datePublished, publishedAt);
  assert.equal(translated.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/en');
  assert.ok(translated.jsonLd);
});

test('verified translated modification times are locale-specific, stable on reruns and shared by OG and JSON-LD', () => {
  const source = documentPost([paragraph('body', '원문 본문')], {
    i18n: null,
    lastEditedAt: '2026-09-21T00:00:00Z',
  });
  const firstAt = Date.parse('2026-09-23T00:00:00Z');
  const sourceMap = {
    body: { content: { en: 'English body', ja: '日本語の本文' } },
  };
  const copy = {
    title: { en: 'English first', ja: '日本語のタイトル' },
    previewText: { en: 'English preview', ja: '日本語の説明' },
  };
  const firstMetadata = buildPostLocalizationSeoMetadata({
    post: source,
    nextI18n: copy,
    nextI18nByBlockId: sourceMap,
    generatedLocales: ['en', 'ja'],
    now: firstAt,
  });
  assert.ok(firstMetadata?.locales.en.modifiedAt);
  const localized = {
    ...source,
    i18n: { ...copy, localizationSeo: firstMetadata },
    document: { ...source.document, i18nByBlockId: sourceMap },
    lastLocalizedAt: new Date(firstAt).toISOString(),
  } as unknown as SafePost;
  const unchangedMetadata = buildPostLocalizationSeoMetadata({
    post: localized,
    nextI18n: localized.i18n,
    nextI18nByBlockId: sourceMap,
    generatedLocales: ['en', 'ja'],
    now: firstAt + 86_400_000,
  });
  const changedCopy = { ...copy, title: { ...copy.title, en: 'English revised' } };
  const changedAt = firstAt + 2 * 86_400_000;
  const changedMetadata = buildPostLocalizationSeoMetadata({
    post: localized,
    nextI18n: changedCopy,
    nextI18nByBlockId: sourceMap,
    generatedLocales: ['en'],
    now: changedAt,
  });
  const revised = {
    ...localized,
    i18n: { ...changedCopy, localizationSeo: changedMetadata },
  } as unknown as SafePost;
  const rerun = {
    ...localized,
    i18n: { ...copy, localizationSeo: unchangedMetadata },
    updatedAt: '2026-10-30T00:00:00Z',
  } as unknown as SafePost;
  for (const [item, locale, expectedAt] of [
    [localized, undefined, '2026-09-21T00:00:00.000Z'],
    [localized, 'en', new Date(firstAt).toISOString()],
    [rerun, 'en', new Date(firstAt).toISOString()],
    [revised, 'en', new Date(changedAt).toISOString()],
    [revised, 'ja', new Date(firstAt).toISOString()],
  ] as const) {
    const seo = buildPostSeoData({ post: item, language: 'ko', urlLanguage: locale });
    assert.equal(seo.article.modifiedTime, expectedAt);
    assert.equal(work(seo)?.dateModified, expectedAt);
  }
  const unverified = {
    ...revised,
    i18n: {
      ...revised.i18n,
      title: { ...changedCopy.title, en: 'Another untracked edit' },
    },
  } as SafePost;
  const seo = buildPostSeoData({ post: unverified, language: 'ko', urlLanguage: 'en' });
  assert.equal(seo.article.modifiedTime, undefined);
  assert.equal(work(seo)?.dateModified, undefined);
});

test('public paywall content changes and free publication share the source OG and graph modification date', () => {
  const item = documentPost([{ id: 'gate', type: 'paywall', key: 'paid' }], {
    i18n: null,
  });
  const seo = buildPostSeoData({
    post: item,
    language: 'en',
    evaluatedAt: Date.parse('2026-10-01T00:00:00Z'),
    paywallsByKey: {
      paid: {
        scope: 'BLOCK',
        freeUnlockEnabled: true,
        freeUnlockAt: '2026-09-22T00:00:00Z',
        updatedAt: '2026-09-24T00:00:00Z',
        structure: { version: 1, blocks: [paragraph('paid-body', '공개된 본문')] },
      },
    } as unknown as Parameters<typeof buildPostSeoData>[0]['paywallsByKey'],
  });
  assert.equal(seo.article.modifiedTime, '2026-09-24T00:00:00.000Z');
  assert.equal(work(seo)?.dateModified, seo.article.modifiedTime);
  assert.equal(work(seo)?.articleBody, '공개된 본문');
});
