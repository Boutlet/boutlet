import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';

import {
  getPostArticlePreview,
  getPostArticleThumbnail,
  splitPostArticleLead,
} from './post-article-preview';

it('separates the actual opening sentence without repeating it in the rest of the preview', () => {
  for (const [text, lead, remainder] of [
    [
      '  모두가 AI 붐에 대해 이야기한다. 실제로 돈을 버는 사람은 누구인가?  ',
      '모두가 AI 붐에 대해 이야기한다.',
      '실제로 돈을 버는 사람은 누구인가?',
    ],
    ['“정말 다른 걸까요?” 다음 문장입니다.', '“정말 다른 걸까요?”', '다음 문장입니다.'],
    [
      '「同じでしょうか？」続きを読んでみましょう。',
      '「同じでしょうか？」',
      '続きを読んでみましょう。',
    ],
    ['違いを調べました。次の文です。', '違いを調べました。', '次の文です。'],
    [
      '첫 단락에는 마침표가 없어요\n\n다음 단락이에요',
      '첫 단락에는 마침표가 없어요',
      '다음 단락이에요',
    ],
  ]) {
    assert.deepEqual(splitPostArticleLead(text), { lead, remainder });
  }
});

it('keeps token dots, common abbreviations and numbered prefixes within the lead', () => {
  for (const lead of [
    'USDC.e의 3.5%와 https://example.com/docs를 확인했어요.',
    'Dr. Kim shared the result.',
    'U.S. companies are growing.',
    'The U.K. is discussing A.I. safety.',
    '1. 먼저 결과를 확인해 보세요.',
  ]) {
    assert.deepEqual(splitPostArticleLead(`${lead} 다음 문장입니다.`), {
      lead,
      remainder: '다음 문장입니다.',
    });
  }
});

it('preserves short, empty and long unpunctuated previews without inventing or dropping text', () => {
  for (const lead of [
    '',
    '짧은 생각이에요',
    '한 문장입니다.',
    '긴 글의 실제 내용 '.repeat(80).trim(),
  ]) {
    assert.deepEqual(splitPostArticleLead(lead), { lead, remainder: '' });
  }
});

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
