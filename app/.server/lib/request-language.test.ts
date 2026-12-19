import assert from 'node:assert/strict';
import test from 'node:test';

import { Currency, Language } from '~/common/config';

import { currencyForAcceptLanguage, getAcceptLanguage } from './request-language';

test('negotiates Japanese from the request Accept-Language header', () => {
  const request = new Request('https://www.boutlet.io', {
    headers: { 'Accept-Language': 'ja-JP,ja;q=0.9,en;q=0.8' },
  });

  assert.equal(getAcceptLanguage(request), Language.JA);
});

test('settings list Korean and KRW second after English and USD', () => {
  assert.deepEqual(Object.values(Language), [Language.EN, Language.KO, Language.JA]);
  assert.deepEqual(Object.values(Currency), [Currency.USD, Currency.KRW, Currency.JPY]);
});

test('maps a matching browser language to the initial currency', () => {
  assert.equal(currencyForAcceptLanguage('en-US,en;q=0.9'), Currency.USD);
  assert.equal(currencyForAcceptLanguage('ja-JP,ja;q=0.9,en;q=0.8'), Currency.JPY);
  assert.equal(currencyForAcceptLanguage('ko-KR,ko;q=0.9,en;q=0.8'), Currency.KRW);
  assert.equal(currencyForAcceptLanguage('fr-FR,fr;q=0.9,ja;q=0.4'), Currency.JPY);
});

test('uses USD when the browser language is missing or unsupported', () => {
  assert.equal(currencyForAcceptLanguage(null), Currency.USD);
  assert.equal(currencyForAcceptLanguage(''), Currency.USD);
  assert.equal(currencyForAcceptLanguage('zh-CN,zh;q=0.9'), Currency.USD);
});
