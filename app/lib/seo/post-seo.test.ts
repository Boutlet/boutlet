import assert from 'node:assert/strict';
import test from 'node:test';

import type { SafePost } from '~/common/types/data.types';

import { DEFAULT_SEO_IMAGE_URL } from './constants';
import { buildPostSeoData, getAvailablePostSeoLocales } from './post-seo';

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
    fallbackText: 'Post by Alice',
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
    modifiedTime: updatedAt,
    section: 'Research',
    tags: ['AI', 'Web3'],
  });
  assert.equal(seo.jsonLd?.['@type'], 'Article');
  assert.equal(seo.jsonLd?.inLanguage, 'en');
  assert.deepEqual(seo.jsonLd?.translationOfWork, {
    '@type': 'Article',
    '@id': 'https://www.boutlet.io/posts/post%2Fid/ko',
    url: 'https://www.boutlet.io/posts/post%2Fid/ko',
    inLanguage: 'ko',
  });
});

test('canonicalizes a missing translation to the explicit source locale', () => {
  const seo = buildPostSeoData({
    post,
    language: 'ja',
    urlLanguage: 'ja',
    fallbackText: 'Alice님의 포스트',
  });

  assert.equal(seo.title, '한국어 제목');
  assert.equal(seo.description, '한국어 설명');
  assert.equal(seo.locale, 'ko');
  assert.equal(seo.ogLocale, 'ko_KR');
  assert.equal(seo.canonicalUrl, 'https://www.boutlet.io/posts/post%2Fid/ko');
  assert.equal(
    seo.alternateUrls.some(({ hrefLang }) => hrefLang === 'ja'),
    false,
  );
});

test('uses explicit self-canonicals for the source locale and reserves base for x-default', () => {
  const source = buildPostSeoData({
    post,
    language: 'ko',
    urlLanguage: 'ko',
    fallbackText: 'Alice님의 포스트',
  });
  const base = buildPostSeoData({
    post,
    language: 'ko',
    fallbackText: 'Alice님의 포스트',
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
  assert.equal(source.jsonLd?.translationOfWork, undefined);
  assert.deepEqual(source.jsonLd?.workTranslation, [
    {
      '@type': 'Article',
      '@id': 'https://www.boutlet.io/posts/post%2Fid/en',
      url: 'https://www.boutlet.io/posts/post%2Fid/en',
      inLanguage: 'en',
    },
  ]);
});

test('advertises a locale when an accessible rendered body field has a translation', () => {
  const bodyTranslated = {
    ...post,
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
    fallbackText: 'Alice님의 포스트',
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
    fallbackText: 'Post by Alice',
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
