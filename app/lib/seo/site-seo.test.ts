import assert from 'node:assert/strict';
import test from 'node:test';

import { getSitePageSeoUrl, resolveSitePageSeo } from './site-seo';

const origin = 'https://www.boutlet.io';

for (const path of [
  '/explore',
  '/markets',
  '/markets/BTC',
  '/channels',
  '/channels/crypto',
]) {
  test(`neutral public ${path} keeps its canonical and advertises optional locale variants`, () => {
    const results = ['en', 'ja', 'ko'].map(
      (language) => resolveSitePageSeo(path, language)!,
    );
    for (const [index, result] of results.entries()) {
      const language = ['en', 'ja', 'ko'][index];
      assert.equal(result.locale, language);
      assert.equal(result.canonicalUrl, `${origin}${path}`);
      assert.deepEqual(result.alternateUrls, results[0].alternateUrls);
      assert.equal(
        result.alternateUrls.find((entry) => entry.hrefLang === language)?.href,
        `${origin}/${language}${path}`,
      );
      assert.equal(
        result.alternateUrls.find((entry) => entry.hrefLang === 'x-default')?.href,
        `${origin}${path}`,
      );
    }
  });
}

test('the neutral home resolves only to locale canonicals and strips URL state', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const url of ['/', '/?sort=latest#feed', `${origin}/?sort=latest#feed`]) {
      const seo = resolveSitePageSeo(url, language)!;
      assert.equal(seo.locale, language);
      assert.equal(seo.canonicalUrl, `${origin}/${language}`);
      assert.deepEqual(seo.alternateUrls, [
        { hrefLang: 'en', href: `${origin}/en` },
        { hrefLang: 'ja', href: `${origin}/ja` },
        { hrefLang: 'ko', href: `${origin}/ko` },
        { hrefLang: 'x-default', href: `${origin}/en` },
      ]);
    }
  }
  assert.equal(resolveSitePageSeo('/')?.canonicalUrl, `${origin}/en`);
  assert.equal(resolveSitePageSeo('/')?.locale, 'en');
});

test('explicit home locales remain self-canonical regardless of the saved language', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const preference of ['en', 'ja', 'ko']) {
      const seo = resolveSitePageSeo(`/${language}/?sort=latest#feed`, preference)!;
      assert.equal(seo.locale, language);
      assert.equal(seo.canonicalUrl, `${origin}/${language}`);
      assert.deepEqual(seo.alternateUrls, resolveSitePageSeo('/')!.alternateUrls);
    }
  }
});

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
  assert.equal(seo.canonicalUrl, `${origin}/explore`);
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

test('all home aliases use canonical-only alternates and an English fallback', () => {
  const alternates = resolveSitePageSeo('/en')!.alternateUrls;
  for (const url of ['/', '/EN', '/JA/', '/Ko?type=signal#feed']) {
    const seo = resolveSitePageSeo(url, 'ko-KR')!;
    assert.deepEqual(seo.alternateUrls, alternates);
    assert.equal(
      seo.alternateUrls.some(({ href }) => href === `${origin}/`),
      false,
    );
  }
  for (const language of [undefined, 'fr', '', 'en_US']) {
    assert.equal(resolveSitePageSeo('/', language)?.canonicalUrl, `${origin}/en`);
  }
});

test('noindex localized homes do not advertise alternate URLs or OG locales', () => {
  const seo = resolveSitePageSeo('/ja?type=signal', 'ko', false)!;
  assert.equal(seo.canonicalUrl, `${origin}/ja`);
  assert.deepEqual(seo.alternateUrls, []);
  assert.deepEqual(seo.ogAlternateLocales, []);
});

test('Outlet metadata has one canonical regardless of UI language and no duplicate language alternatives', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const path of ['/outlet?q=example', '/ko/outlet/', '/EN/OUTLET']) {
      const seo = resolveSitePageSeo(path, language)!;
      assert.equal(seo.locale, language);
      assert.equal(seo.canonicalUrl, `${origin}/outlet`);
      assert.deepEqual(seo.alternateUrls, []);
      assert.deepEqual(seo.ogAlternateLocales, []);
      assert.equal(getSitePageSeoUrl('/outlet', path), `${origin}/outlet`);
    }
  }
  const library = resolveSitePageSeo('/ko/outlet/library', 'ko', false)!;
  assert.equal(library.canonicalUrl, `${origin}/outlet/library`);
  assert.deepEqual(library.alternateUrls, []);
  assert.deepEqual(library.ogAlternateLocales, []);
});
