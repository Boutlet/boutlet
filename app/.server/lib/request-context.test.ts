import assert from 'node:assert/strict';
import test from 'node:test';

import { Currency, Language } from '~/common/config';

import { createRequestCookies } from '../services/cookies/cookie.service';
import { createRequestContext } from './request-context';

const cookies = {
  getLanguage: () => Language.KO,
  getTheme: () => null,
  getCurrency: () => Currency.KRW,
  getUserSessionKey: () => null,
  getVisitorSessionKey: () => null,
  setLanguage: () => '',
  setTheme: () => '',
  setCurrency: () => '',
} satisfies ReturnType<typeof createRequestCookies>;

const dependencies = {
  readSession: async () => null,
  readUser: async () => null,
  loadLocale: async () => ({}),
  createCookies: () => cookies,
};

test('post route content language cannot override cookie UI language through URL or params', () => {
  const context = createRequestContext(
    new Request('https://www.boutlet.io/posts/post/en'),
    { lang: 'en', langOrSlug: 'ko' },
    dependencies,
  );

  assert.equal(context.getLanguage(), Language.KO);
});

test('invalid route language falls back to the cookie language', () => {
  const context = createRequestContext(
    new Request('https://www.boutlet.io/posts/post/invalid'),
    { lang: 'invalid' },
    dependencies,
  );

  assert.equal(context.getLanguage(), Language.KO);
});

test('Japanese post content does not change the cookie UI language', () => {
  const context = createRequestContext(
    new Request('https://www.boutlet.io/posts/post/ja'),
    { lang: 'ja' },
    dependencies,
  );

  assert.equal(context.getLanguage(), Language.KO);
});

test('each public URL prefix overrides cookies without relying on route params', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const path of ['', '/explore', '/markets/BTC', '/channels/crypto']) {
      const context = createRequestContext(
        new Request(`https://www.boutlet.io/${language}${path}`),
        {},
        dependencies,
      );
      assert.equal(context.getLanguage(), language);
    }
  }
});

test('a user handle resembling a language does not override preferences', () => {
  const context = createRequestContext(
    new Request('https://www.boutlet.io/@en'),
    {},
    dependencies,
  );
  assert.equal(context.getLanguage(), Language.KO);
});

test('market resources accept a validated explicit language without changing document preferences', () => {
  const resource = createRequestContext(
    new Request('https://www.boutlet.io/resources/markets/assets', {
      headers: { 'X-Boutlet-Language': 'ja' },
    }),
    {},
    dependencies,
  );
  assert.equal(resource.getLanguage(), Language.JA);
  const invalid = createRequestContext(
    new Request('https://www.boutlet.io/resources/markets/assets', {
      headers: { 'X-Boutlet-Language': 'es' },
    }),
    {},
    dependencies,
  );
  assert.equal(invalid.getLanguage(), Language.KO);
  const page = createRequestContext(
    new Request('https://www.boutlet.io/explore', {
      headers: { 'X-Boutlet-Language': 'ja' },
    }),
    {},
    dependencies,
  );
  assert.equal(page.getLanguage(), Language.KO);
});

test('post UI language uses saved preference before browser language, then defaults to English', () => {
  const options = { getSecret: () => 'test-secret', isSecure: () => false };
  const preferred = createRequestCookies(new Request('https://www.boutlet.io'), options);
  const cookie = preferred.setLanguage(Language.KO).split(';', 1)[0];
  const realCookies = {
    ...dependencies,
    createCookies: (request: Request) => createRequestCookies(request, options),
  };
  for (const [headers, expected] of [
    [{ Cookie: cookie, 'Accept-Language': 'ja-JP' }, Language.KO],
    [{ 'Accept-Language': 'ja-JP' }, Language.JA],
    [{ 'Accept-Language': 'fr-FR' }, Language.EN],
    [{}, Language.EN],
  ] as const) {
    const context = createRequestContext(
      new Request('https://www.boutlet.io/posts/post/en', { headers }),
      { lang: 'en' },
      realCookies,
    );
    assert.equal(context.getLanguage(), expected);
  }
});

test('legal page language keeps precedence over the saved UI preference', () => {
  for (const [path, language] of [
    ['/terms/en-US', Language.EN],
    ['/privacy/ja', Language.JA],
  ] as const) {
    const context = createRequestContext(
      new Request(`https://www.boutlet.io${path}`),
      { langOrSlug: language },
      dependencies,
    );
    assert.equal(context.getLanguage(), language);
  }
});

test('Outlet uses saved preference, browser language, then English on its shared URLs', () => {
  const options = { getSecret: () => 'test-secret', isSecure: () => false };
  const preferred = createRequestCookies(new Request('https://www.boutlet.io'), options);
  const cookie = preferred.setLanguage(Language.KO).split(';', 1)[0];
  const realCookies = {
    ...dependencies,
    createCookies: (request: Request) => createRequestCookies(request, options),
  };
  for (const path of ['/outlet', '/outlet/library', '/ja/outlet', '/en/outlet/library']) {
    for (const [headers, expected] of [
      [{ Cookie: cookie, 'Accept-Language': 'ja-JP' }, Language.KO],
      [{ 'Accept-Language': 'ja-JP' }, Language.JA],
      [{ 'Accept-Language': 'fr-FR' }, Language.EN],
      [{}, Language.EN],
    ] as const) {
      const context = createRequestContext(
        new Request(`https://www.boutlet.io${path}`, { headers }),
        {},
        realCookies,
      );
      assert.equal(context.getLanguage(), expected, path);
    }
  }
});
