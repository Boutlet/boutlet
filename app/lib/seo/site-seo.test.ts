import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveSitePageSeo } from './site-seo';

const origin = 'https://www.boutlet.io';

for (const path of [
  '/',
  '/explore',
  '/markets',
  '/markets/BTC',
  '/channels',
  '/channels/crypto',
]) {
  test(`localized public ${path} has reciprocal alternates and a matching canonical`, () => {
    const results = ['en', 'ja', 'ko'].map(
      (language) => resolveSitePageSeo(path, language)!,
    );
    for (const [index, result] of results.entries()) {
      const language = ['en', 'ja', 'ko'][index];
      assert.equal(result.locale, language);
      assert.equal(
        result.canonicalUrl,
        `${origin}/${language}${path === '/' ? '' : path}`,
      );
      assert.deepEqual(result.alternateUrls, results[0].alternateUrls);
      assert.equal(
        result.alternateUrls.find((entry) => entry.hrefLang === language)?.href,
        result.canonicalUrl,
      );
      assert.equal(
        result.alternateUrls.find((entry) => entry.hrefLang === 'x-default')?.href,
        `${origin}${path}`,
      );
    }
  });
}

test('an explicit canonical locale wins over the preference and strips noncanonical state', () => {
  const seo = resolveSitePageSeo('/ja/markets/BTC?watchlist=1#chart', 'ko')!;
  assert.equal(seo.canonicalUrl, `${origin}/ja/markets/BTC`);
  assert.equal(seo.locale, 'ja');
  assert.equal(seo.alternateUrls.length, 4);
});

test('personal, profile, post and legal URLs retain their own separate URL policies', () => {
  for (const path of [
    '/compose',
    '/bookmarks',
    '/notifications',
    '/@alice',
    '/@alice/accounts',
    '/posts/id/ko',
    '/terms/ko',
    '/privacy/ja',
    '/leaderboard',
  ]) {
    assert.equal(resolveSitePageSeo(path, 'ko'), null, path);
  }
  assert.equal(resolveSitePageSeo('https://example.com/markets', 'ko'), null);
});

test('noindex pages cannot advertise indexable language alternatives', () => {
  const seo = resolveSitePageSeo('/explore?q=private', 'ko', false)!;
  assert.equal(seo.canonicalUrl, `${origin}/ko/explore`);
  assert.deepEqual(seo.alternateUrls, []);
  assert.deepEqual(seo.ogAlternateLocales, []);
});

test('static URL aliases normalize canonical and x-default paths consistently', () => {
  const seo = resolveSitePageSeo('https://www.boutlet.io/KO/EXPLORE/', 'en');
  assert.equal(seo?.locale, 'ko');
  assert.equal(seo?.canonicalUrl, 'https://www.boutlet.io/ko/explore');
  assert.equal(
    seo?.alternateUrls.find((link) => link.hrefLang === 'x-default')?.href,
    'https://www.boutlet.io/explore',
  );
});
