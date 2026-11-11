import assert from 'node:assert/strict';
import test from 'node:test';

import { Language } from '~/common/config';

import {
  getHomePathLanguage,
  getLocalizedSitePath,
  getSitePathLanguage,
  getUiRouteLanguage,
  isLocalizedSitePath,
  stripSitePathLanguage,
} from './site-path';

test('public localized paths preserve state and replace an existing locale', () => {
  assert.equal(getLocalizedSitePath('/', 'en'), '/en');
  assert.equal(getLocalizedSitePath('/?sort=latest#feed', 'ko'), '/ko?sort=latest#feed');
  assert.equal(
    getLocalizedSitePath('/ja/explore?q=hello#results', 'ko'),
    '/ko/explore?q=hello#results',
  );
  assert.equal(
    getLocalizedSitePath('/markets/BTC?exchange=upbit&quote=KRW', 'en'),
    '/en/markets/BTC?exchange=upbit&quote=KRW',
  );
  assert.equal(getLocalizedSitePath('/channels/crypto/', 'ja-JP'), '/ja/channels/crypto');
  assert.equal(stripSitePathLanguage('/ko?q=hello'), '/?q=hello');
  assert.equal(
    stripSitePathLanguage('/ja/channels/crypto#posts'),
    '/channels/crypto#posts',
  );
});

test('prefixes apply only to implemented public routes', () => {
  for (const path of [
    '/',
    '/explore',
    '/markets',
    '/markets/BTC',
    '/channels',
    '/channels/crypto',
  ]) {
    assert.equal(isLocalizedSitePath(path), true);
    assert.equal(getSitePathLanguage(getLocalizedSitePath(path, 'ko')), Language.KO);
  }
  for (const path of [
    '/posts/1/en',
    '/terms/ko',
    '/privacy/ja',
    '/@jin',
    '/@jin/accounts',
    '/outlet',
    '/outlet/library',
    '/compose',
    '/leaderboard',
    '/resources/markets/assets',
    '//outside.example/markets',
    'https://outside.example/markets',
  ]) {
    assert.equal(isLocalizedSitePath(path), false);
    assert.equal(getLocalizedSitePath(path, 'ko'), path);
  }
  assert.equal(getSitePathLanguage('/en/@jin'), null);
  assert.equal(getSitePathLanguage('/fr/explore'), null);
  assert.equal(getLocalizedSitePath('/explore', 'es'), '/explore');
});

test('post content suffixes never override UI preferences while legal pages remain localized', () => {
  assert.equal(getUiRouteLanguage('/posts/id/ko'), null);
  assert.equal(getUiRouteLanguage('/posts/id/en-US'), null);
  assert.equal(getUiRouteLanguage('/posts/id/ja'), null);
  assert.equal(getUiRouteLanguage('/terms/en-US'), Language.EN);
  assert.equal(getUiRouteLanguage('/privacy/ja'), Language.JA);
  assert.equal(getUiRouteLanguage('/posts/id/es'), null);
  assert.equal(getUiRouteLanguage('/posts/id/edit'), null);
  assert.equal(getUiRouteLanguage('/@en'), null);
});

test('case-insensitive route aliases retain stable language and lowercase static canonical segments', () => {
  assert.equal(getSitePathLanguage('/KO/EXPLORE'), Language.KO);
  assert.equal(getUiRouteLanguage('/POSTS/id/JA'), null);
  assert.equal(getUiRouteLanguage('/PRIVACY/JA'), Language.JA);
  assert.equal(getLocalizedSitePath('/KO/EXPLORE?q=test', 'ko'), '/ko/explore?q=test');
  assert.equal(getLocalizedSitePath('/EN/MARKETS/BTC', 'en'), '/en/markets/BTC');
  assert.equal(
    getLocalizedSitePath('/JA/CHANNELS/Mixed-Case', 'ja'),
    '/ja/channels/Mixed-Case',
  );
});

test('only exact localized home entries save the UI preference', () => {
  for (const [path, language] of [
    ['/en', Language.EN],
    ['/ja/', Language.JA],
    ['/KO?sort=latest#feed', Language.KO],
  ] as const) {
    assert.equal(getHomePathLanguage(path), language);
  }
  for (const path of [
    '/',
    '/fr',
    '/en/explore',
    '/ko/markets/BTC',
    '/ja/channels/crypto',
    '/terms/ko',
    '/posts/id/en',
    '/@en',
    '/en.data',
    '/ja/_.data',
  ]) {
    assert.equal(getHomePathLanguage(path), null, path);
  }
});

test('document locale paths localize the UI without joining public locale prefixes', () => {
  for (const [path, language] of [
    ['/docs/en/overview', Language.EN],
    ['/docs/ja/search?q=Signal', Language.JA],
    ['/docs/ko/raw/overview.md', Language.KO],
  ] as const) {
    assert.equal(getUiRouteLanguage(path), language);
    assert.equal(getSitePathLanguage(path), null);
    assert.equal(getHomePathLanguage(path), null);
    assert.equal(getLocalizedSitePath(path, 'ja'), path);
  }
  assert.equal(getUiRouteLanguage('/docs/fr/overview'), null);
  assert.equal(getUiRouteLanguage('/docs'), null);
});

test('Outlet URLs remain neutral and retired aliases cannot select a UI language', () => {
  for (const language of ['en', 'ja', 'ko']) {
    assert.equal(
      getLocalizedSitePath('/outlet?q=test#cards', language),
      '/outlet?q=test#cards',
    );
    assert.equal(
      getLocalizedSitePath('/JA/OUTLET/LIBRARY?cursor=next', language),
      '/outlet/library?cursor=next',
    );
    assert.equal(
      stripSitePathLanguage(`/${language}/outlet/library#cards`),
      '/outlet/library#cards',
    );
    assert.equal(getSitePathLanguage(`/${language}/outlet/library`), null);
    assert.equal(getUiRouteLanguage(`/${language}/outlet`), null);
    assert.equal(getUiRouteLanguage(`/${language}/outlet/library`), null);
    assert.equal(isLocalizedSitePath(`/${language}/outlet`), false);
  }
  assert.equal(getSitePathLanguage('/ja/outlet/unknown'), null);
});
