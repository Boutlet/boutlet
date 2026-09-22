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
