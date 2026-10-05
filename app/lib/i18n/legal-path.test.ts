import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveLegalLanguagePath } from './legal-path';

test('legal entry URLs negotiate language, explicit supported URLs remain stable', () => {
  assert.deepEqual(resolveLegalLanguagePath('terms'), {
    language: null,
    redirectPath: null,
    notFound: false,
  });
  for (const language of ['en', 'ja', 'ko']) {
    assert.deepEqual(resolveLegalLanguagePath('privacy', language), {
      language,
      redirectPath: null,
      notFound: false,
    });
  }
});

test('legal aliases normalize to the canonical UI language, arbitrary slugs are not content versions', () => {
  assert.equal(resolveLegalLanguagePath('terms', 'en-US').redirectPath, '/terms/en');
  assert.equal(resolveLegalLanguagePath('privacy', 'KO_kr').redirectPath, '/privacy/ko');
  for (const raw of ['fr', 'hello', 'ko-anything', 'ja/../en']) {
    assert.equal(resolveLegalLanguagePath('terms', raw).notFound, true);
  }
});
