import assert from 'node:assert/strict';
import test from 'node:test';

import { isLanguage } from './use-language';

test('accepts each supported base language and rejects unknown values', () => {
  for (const language of ['en', 'ja', 'ko']) {
    assert.equal(isLanguage(language), true);
  }
  assert.equal(isLanguage('ja-JP'), false);
  assert.equal(isLanguage('zh'), false);
});
