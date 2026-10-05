import assert from 'node:assert/strict';
import test from 'node:test';

import { toPostDetailPage } from './post-detail';
import { validateCachedPostDetailLocale } from './post-detail-locale';

const post = {
  id: 'post',
  lang: 'KO',
  title: '원문 제목',
  previewText: '원문 미리보기',
  i18n: { title: { en: 'English title' }, previewText: { en: 'English preview' } },
  document: {
    structure: {
      version: 1,
      blocks: [
        {
          id: 'paragraph',
          type: 'paragraph',
          content: [{ type: 'text', text: '원문 본문' }],
        },
      ],
    },
    i18nByBlockId: { paragraph: { content: { en: 'English body' } } },
  },
};
const page = toPostDetailPage({ post }, post.id);

test('a Korean UI cache can satisfy an explicit English content URL without changing its scope', () => {
  assert.deepEqual(
    validateCachedPostDetailLocale({
      page,
      postId: post.id,
      preferredLocale: 'ko',
      requestedLocale: 'en',
    }),
    { contentLanguage: 'en' },
  );
  assert.deepEqual(
    validateCachedPostDetailLocale({
      page,
      postId: post.id,
      preferredLocale: 'ja',
      requestedLocale: 'ko',
    }),
    { contentLanguage: 'ko' },
  );
});

test('a neutral entry uses the preferred content language independently of the explicit URL policy', () => {
  assert.deepEqual(
    validateCachedPostDetailLocale({ page, postId: post.id, preferredLocale: 'en' }),
    { contentLanguage: 'en' },
  );
  assert.deepEqual(
    validateCachedPostDetailLocale({ page, postId: post.id, preferredLocale: 'ja' }),
    { contentLanguage: 'ko' },
  );
});

test('cached missing translations, aliases and invalid locales defer to fresh server redirects or 404s', () => {
  for (const requestedLocale of ['ja', 'en-US', 'EN', 'fr', 'invalid']) {
    assert.equal(
      validateCachedPostDetailLocale({
        page,
        postId: post.id,
        preferredLocale: 'ko',
        requestedLocale,
      }),
      null,
    );
  }
});

test('textless posts retain one base URL and a language-free body, including in Korean UI caches', () => {
  const neutral = toPostDetailPage(
    {
      post: {
        id: 'post',
        lang: 'EN',
        title: null,
        previewText: null,
        document: {
          structure: {
            version: 1,
            blocks: [{ id: 'image', type: 'image', fileId: 'file' }],
          },
        },
      },
    },
    post.id,
  );
  assert.deepEqual(
    validateCachedPostDetailLocale({
      page: neutral,
      postId: post.id,
      preferredLocale: 'ko',
    }),
    { contentLanguage: null },
  );
  assert.equal(
    validateCachedPostDetailLocale({
      page: neutral,
      postId: post.id,
      preferredLocale: 'ko',
      requestedLocale: 'en',
    }),
    null,
  );
});

test('mismatched and empty cache pages never provide another post locale', () => {
  assert.equal(
    validateCachedPostDetailLocale({ page, postId: 'another', preferredLocale: 'ko' }),
    null,
  );
  assert.equal(
    validateCachedPostDetailLocale({
      page: { ...page, items: [] },
      postId: post.id,
      preferredLocale: 'ko',
    }),
    null,
  );
});
