import assert from 'node:assert/strict';
import test from 'node:test';

import { getLocalizedPostPath } from './post-localized-path';

test('UI post links use the neutral URL for every source and preferred language', () => {
  for (const lang of ['ko', 'en', 'es', 'OTHER', 'UNKNOWN']) {
    const post = {
      id: 'post/id',
      lang,
      title: '원문',
      previewText: '설명',
      i18n: { title: { en: 'Original' }, previewText: { en: 'Description' } },
    };
    for (const language of ['en', 'ja', 'ko', null])
      assert.equal(getLocalizedPostPath(post, language), '/posts/post%2Fid');
  }
});

test('paid UI links remain neutral with or without public paywall context', () => {
  for (const accessMode of ['PREMIUM', 'BLOCK_PAYWALL']) {
    const post = { id: 'paid/id', lang: 'ko', accessMode, title: '원문' };
    assert.equal(getLocalizedPostPath(post, 'en'), '/posts/paid%2Fid');
    assert.equal(getLocalizedPostPath(post, 'en', { now: 123 }), '/posts/paid%2Fid');
    assert.equal(
      getLocalizedPostPath(post, 'en', { paywallsByKey: {} }),
      '/posts/paid%2Fid',
    );
  }
});

test('media-only and incomplete documents do not acquire the default English suffix', () => {
  for (const document of [
    null,
    {
      structure: { version: 1, blocks: [{ id: 'image', type: 'image', fileId: 'file' }] },
    },
  ]) {
    for (const language of ['en', 'ja', 'ko'])
      assert.equal(
        getLocalizedPostPath({ id: 'image/post', lang: 'EN', document }, language),
        '/posts/image%2Fpost',
      );
  }
});
