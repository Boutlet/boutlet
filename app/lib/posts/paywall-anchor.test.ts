import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getPaywallAnchorId,
  getPaywallPostPath,
  readPaywallAnchor,
} from './paywall-anchor';

test('permalinks encode post IDs and round-trip arbitrary section keys without changing their identity', () => {
  for (const key of ['paid-section', '한글 / ? # %', 'a%2Fb', 'a/b']) {
    const href = getPaywallPostPath({ postId: 'post/id', paywallKey: key });
    const url = new URL(href, 'https://www.boutlet.io');
    assert.equal(url.pathname, '/posts/post%2Fid');
    assert.equal(readPaywallAnchor(url.hash), getPaywallAnchorId(key));
  }
  assert.notEqual(getPaywallAnchorId('a/b'), getPaywallAnchorId('a%2Fb'));
});

test('unrelated and malformed fragments do not become payment-section targets', () => {
  for (const hash of ['', '#comment', '#paywall-', '#paywall-%E0%A4%A', 'paywall-a'])
    assert.equal(readPaywallAnchor(hash), null);
});

test('localized section links follow canonical post language rules and preserve encoded anchors', () => {
  const args = {
    postId: 'post/id',
    paywallKey: '한글 #',
    localization: { sourceLocale: 'ko', availableLocales: ['ko', 'en'] },
  };
  const english = new URL(
    getPaywallPostPath({ ...args, language: 'en-US' }),
    'https://boutlet.test',
  );
  assert.equal(english.pathname, '/posts/post%2Fid/en');
  assert.equal(readPaywallAnchor(english.hash), getPaywallAnchorId(args.paywallKey));
  for (const language of ['ko', 'ja', 'es', null]) {
    assert.equal(
      new URL(getPaywallPostPath({ ...args, language }), english).pathname,
      '/posts/post%2Fid',
    );
  }
  assert.equal(
    new URL(
      getPaywallPostPath({
        ...args,
        language: 'en',
        localization: { ...args.localization, languageNeutral: true },
      }),
      english,
    ).pathname,
    '/posts/post%2Fid',
  );
});
