import assert from 'node:assert/strict';
import test from 'node:test';

import { Language } from '~/common/config';

import { getAcceptLanguage } from './request-language';

test('negotiates Japanese from the request Accept-Language header', () => {
  const request = new Request('https://www.boutlet.io', {
    headers: { 'Accept-Language': 'ja-JP,ja;q=0.9,en;q=0.8' },
  });

  assert.equal(getAcceptLanguage(request), Language.JA);
});
