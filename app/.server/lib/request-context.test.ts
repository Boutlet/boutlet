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

test('post route language takes priority over cookie and legacy legal params', () => {
  const context = createRequestContext(
    new Request('https://www.boutlet.io/posts/post/en'),
    { lang: 'en', langOrSlug: 'ko' },
    dependencies,
  );

  assert.equal(context.getLanguage(), Language.EN);
});

test('invalid route language falls back to the cookie language', () => {
  const context = createRequestContext(
    new Request('https://www.boutlet.io/posts/post/invalid'),
    { lang: 'invalid' },
    dependencies,
  );

  assert.equal(context.getLanguage(), Language.KO);
});

test('Japanese route language is accepted ahead of the cookie language', () => {
  const context = createRequestContext(
    new Request('https://www.boutlet.io/posts/post/ja'),
    { lang: 'ja' },
    dependencies,
  );

  assert.equal(context.getLanguage(), Language.JA);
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
