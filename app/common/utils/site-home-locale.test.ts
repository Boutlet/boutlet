import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getHomeCanonicalVariants,
  HOME_DEFAULT_LOCALE,
  HOME_LOCALES,
  resolveHomeLocaleRoute,
} from './site-home-locale';

test('all canonical homes are stable 200 routes regardless of the UI preference', () => {
  assert.equal(HOME_DEFAULT_LOCALE, 'en');
  assert.deepEqual(HOME_LOCALES, ['en', 'ja', 'ko']);
  assert.deepEqual(getHomeCanonicalVariants(), [
    { locale: 'en', path: '/en' },
    { locale: 'ja', path: '/ja' },
    { locale: 'ko', path: '/ko' },
  ]);
  for (const { locale, path } of getHomeCanonicalVariants())
    for (const preference of [undefined, null, 'en', 'ja', 'ko', 'unsupported'])
      assert.deepEqual(resolveHomeLocaleRoute(path, preference), {
        locale,
        canonicalPath: path,
      });
});

test('the neutral root temporarily redirects using normalized language preferences', () => {
  for (const [preference, locale] of [
    ['en', 'en'],
    ['EN-us', 'en'],
    ['ja-JP', 'ja'],
    ['ko', 'ko'],
    ['KO-kr', 'ko'],
  ] as const)
    assert.deepEqual(resolveHomeLocaleRoute('/', preference), {
      locale,
      canonicalPath: `/${locale}`,
      redirect: { status: 302, path: `/${locale}` },
    });
});

test('absent, unsupported or malformed preferences fall back to English without URL injection', () => {
  for (const preference of [
    undefined,
    null,
    '',
    'fr',
    'zh-CN',
    'UNKNOWN',
    'ko_KR',
    'ko-',
    'ko--KR',
    ' ko ',
    'ko?next=//example.com',
    '../ja',
    '//example.com',
  ])
    assert.deepEqual(resolveHomeLocaleRoute('/', preference), {
      locale: 'en',
      canonicalPath: '/en',
      redirect: { status: 302, path: '/en' },
    });
});

test('case and trailing-slash home aliases normalize once with a permanent redirect', () => {
  for (const locale of HOME_LOCALES)
    for (const pathname of [
      `/${locale}/`,
      `/${locale.toUpperCase()}`,
      `/${locale.toUpperCase()}/`,
    ]) {
      const route = resolveHomeLocaleRoute(pathname, 'fr');
      assert.deepEqual(route, {
        locale,
        canonicalPath: `/${locale}`,
        redirect: { status: 308, path: `/${locale}` },
      });
      assert.equal(resolveHomeLocaleRoute(route!.redirect!.path)?.redirect, undefined);
    }
});

test('other pages and request syntaxes are outside the home policy', () => {
  for (const pathname of [
    '',
    '//',
    '/en//',
    '/fr',
    '/en-US',
    '/ko_KR',
    '/%65n',
    '/explore',
    '/en/explore',
    '/markets',
    '/ja/markets/BTC',
    '/ko/channels/dev-hub',
    '/posts/post/en',
    '/terms/ko',
    '/docs/en',
    '/?sort=latest',
    '/en?sort=latest',
    '/ko#feed',
    '/en.data',
    'https://www.boutlet.io/en',
  ])
    assert.equal(resolveHomeLocaleRoute(pathname, 'ko'), null, pathname);
});

test('canonical variant results can be consumed without mutating later calls', () => {
  const variants = getHomeCanonicalVariants();
  variants[0].path = '/changed';
  variants.pop();
  assert.deepEqual(getHomeCanonicalVariants(), [
    { locale: 'en', path: '/en' },
    { locale: 'ja', path: '/ja' },
    { locale: 'ko', path: '/ko' },
  ]);
});
