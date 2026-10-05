import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';

import { getPostArticlePreview, getPostArticleThumbnail } from './post-article-preview';

it('uses translated article text and removes a repeated heading without removing a partial word', () => {
  const post = {
    title: 'AI',
    previewText: 'AI is helpful',
    i18n: {
      title: { ko: '함께 만드는 리서치' },
      previewText: { ko: '함께 만드는 리서치\n출처와 맥락을 확인합니다.' },
    },
  } as SafePost;
  assert.deepEqual(getPostArticlePreview(post, 'ko-KR'), {
    title: '함께 만드는 리서치',
    description: '출처와 맥락을 확인합니다.',
  });
  assert.deepEqual(getPostArticlePreview(post, 'en'), {
    title: 'AI',
    description: 'is helpful',
  });
  assert.equal(
    getPostArticlePreview({ ...post, previewText: 'AIs are useful' }, 'en').description,
    'AIs are useful',
  );
});

it('handles missing, blank and malformed translated text without a duplicate or empty heading', () => {
  const post = {
    title: 'Title',
    previewText: 'Title',
    i18n: { title: { en: 123 }, previewText: { en: ' ' } },
  } as SafePost;
  assert.deepEqual(getPostArticlePreview(post, 'en'), {
    title: 'Title',
    description: '',
  });
  assert.deepEqual(
    getPostArticlePreview({ title: null, previewText: null, i18n: null }, 'ko'),
    { title: '', description: '' },
  );
});

it('prefers refreshed thumbnail signatures and uses original metadata when preview is absent', () => {
  const post = {
    thumbnailFileId: 'cover',
    thumbnailFile: {
      renderCache: {
        version: 1,
        preview: { url: '/old-preview' },
        original: { url: '/old-original', blurhash: 'hash' },
      },
    },
  } as SafePost;
  assert.deepEqual(getPostArticleThumbnail(post), {
    url: '/old-preview',
    blurhash: 'hash',
  });
  const files = {
    cover: {
      id: 'cover',
      publicUrl: null,
      mimeType: 'image/jpeg',
      renderCache: {
        original: { url: '/signed-original', blurhash: 'new-hash' },
      },
    },
  } satisfies HomePostsResources['filesById'];
  assert.deepEqual(getPostArticleThumbnail(post, files), {
    url: '/signed-original',
    blurhash: 'new-hash',
  });
  assert.equal(
    getPostArticleThumbnail({ thumbnailFileId: null, thumbnailFile: null }),
    null,
  );
});

it('bypasses translated metadata when original text is selected', () => {
  const post = {
    title: '원문 제목',
    previewText: '원문 제목\n원문 미리보기',
    i18n: {
      title: { en: 'Translated title' },
      previewText: { en: 'Translated preview' },
    },
  } as SafePost;
  assert.deepEqual(getPostArticlePreview(post, null), {
    title: '원문 제목',
    description: '원문 미리보기',
  });
  assert.deepEqual(getPostArticlePreview(post, 'en'), {
    title: 'Translated title',
    description: 'Translated preview',
  });
});

it('prefers the real original metadata over stale source maps and does not revive removed fields', () => {
  const post = {
    lang: 'KO',
    title: 'Current title',
    previewText: 'Current preview',
    i18n: {
      title: { ko: 'Stale title', en: 'Translated title' },
      previewText: { ko: 'Stale preview', en: 'Translated preview' },
    },
  } as unknown as SafePost;
  assert.deepEqual(getPostArticlePreview(post, 'ko-KR'), {
    title: 'Current title',
    description: 'Current preview',
  });
  assert.deepEqual(
    getPostArticlePreview({ ...post, title: null, previewText: null }, 'en'),
    { title: '', description: '' },
  );
});
