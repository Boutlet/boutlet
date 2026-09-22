import assert from 'node:assert/strict';
import test from 'node:test';

import jaCategories from '~/locales/ja/channels/categories.json';

import {
  getChannelCategoryLabels,
  getLocalizedChannelDescription,
  getLocalizedChannelName,
} from './channel-presentation';

const channel = {
  name: '리서치',
  shortDescription: '원문 요약',
  description: '원문 설명',
  i18n: {
    name: { en: 'Research', ja: 'リサーチ' },
    description: { en: 'Research discussions', ja: '研究について語るチャンネル' },
  },
};

test('reads Japanese channel fields and falls back to source fields', () => {
  assert.equal(getLocalizedChannelName(channel, 'ja-JP'), 'リサーチ');
  assert.equal(
    getLocalizedChannelDescription(channel, 'ja-JP'),
    '研究について語るチャンネル',
  );
  assert.equal(getLocalizedChannelName(channel, 'ko-KR'), '리서치');
  assert.equal(getLocalizedChannelDescription(channel, 'ko-KR'), '원문 요약');
});

test('uses Japanese category labels while preserving unknown codes', () => {
  assert.deepEqual(getChannelCategoryLabels(['NEWS', 'UNKNOWN'], undefined, 'ja'), [
    jaCategories.NEWS,
    'UNKNOWN',
  ]);
});
