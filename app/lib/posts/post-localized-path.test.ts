import assert from 'node:assert/strict';
import test from 'node:test';

import { getLocalizedPostPath } from './post-localized-path';

const post = {
  id: 'post/id',
  lang: 'ko',
  title: '원문',
  previewText: '설명',
  i18n: { title: { en: 'Original' }, previewText: { en: 'Description' } },
};

test('post links preserve an eligible translation and use the real source otherwise', () => {
  assert.equal(getLocalizedPostPath(post, 'en'), '/posts/post%2Fid/en');
  assert.equal(getLocalizedPostPath(post, 'ja'), '/posts/post%2Fid/ko');
  assert.equal(getLocalizedPostPath(post, null), '/posts/post%2Fid/ko');
  assert.equal(
    getLocalizedPostPath({ ...post, lang: 'es' }, null),
    '/posts/post%2Fid/es',
  );
  assert.equal(
    getLocalizedPostPath({ id: 'unknown', lang: 'OTHER' }, 'en'),
    '/posts/unknown',
  );
});

test('paid post links require a paywall metadata context and otherwise use a neutral entry', () => {
  for (const accessMode of ['PREMIUM', 'BLOCK_PAYWALL']) {
    const paid = { ...post, accessMode };
    assert.equal(getLocalizedPostPath(paid, 'en'), '/posts/post%2Fid');
    assert.equal(getLocalizedPostPath(paid, 'en', { now: 123 }), '/posts/post%2Fid');
    assert.equal(
      getLocalizedPostPath(paid, 'en', { paywallsByKey: {} }),
      '/posts/post%2Fid/en',
      'a real resource envelope can explicitly describe an empty public paywall context',
    );
  }
});

test('complete textless media posts link to the same neutral URL in every UI language', () => {
  const media = {
    id: 'image/post',
    lang: 'KO',
    accessMode: 'FREE',
    document: {
      structure: { version: 1, blocks: [{ id: 'image', type: 'image', fileId: 'file' }] },
    },
  };
  for (const language of ['en', 'ja', 'ko'])
    assert.equal(getLocalizedPostPath(media, language), '/posts/image%2Fpost');
  assert.equal(
    getLocalizedPostPath({ ...media, document: null }, 'en'),
    '/posts/image%2Fpost/ko',
  );
  const premium = { ...media, accessMode: 'PREMIUM' };
  const options = {
    now: Date.parse('2026-10-05T00:00:00Z'),
    paywallsByKey: {
      gate: {
        scope: 'POST',
        freeUnlockEnabled: true,
        freeUnlockAt: '2026-10-04T00:00:00Z',
      },
    },
  };
  assert.equal(getLocalizedPostPath(premium, 'en', options), '/posts/image%2Fpost');
});
