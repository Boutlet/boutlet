import assert from 'node:assert/strict';
import test from 'node:test';

import { getLanguageTargetPath } from './language-target';

test('global language settings retain public route and legal page state', () => {
  assert.equal(
    getLanguageTargetPath('/ja/explore?q=test#results', 'ko'),
    '/ko/explore?q=test#results',
  );
  assert.equal(getLanguageTargetPath('/terms/en', 'ja'), '/terms/ja');
  assert.equal(
    getLanguageTargetPath('/privacy?ref=footer', 'ko'),
    '/privacy/ko?ref=footer',
  );
  assert.equal(getLanguageTargetPath('/@jin/accounts', 'ja'), '/@jin/accounts');
});

test('global language settings preserve the explicit post language and navigation state', () => {
  for (const path of [
    '/posts/post/en?ref=share#comment',
    '/posts/post/ko',
    '/posts/post/es',
    '/posts/post',
    '/posts/post/edit',
  ]) {
    for (const language of ['en', 'ja', 'ko']) {
      assert.equal(getLanguageTargetPath(path, language), path);
    }
  }
  assert.equal(
    getLanguageTargetPath('//evil.example/terms', 'ko'),
    '//evil.example/terms',
  );
});

test('footer language shortcuts always lead to the chosen root page without carrying page state', () => {
  for (const path of [
    '/posts/post/en?ref=share#comment',
    '/ja/explore?q=test#results',
    '/privacy/ko',
    '/@jin/accounts',
  ]) {
    for (const language of ['en', 'ja', 'ko']) {
      assert.equal(
        getLanguageTargetPath(path, language, { destination: 'root' }),
        `/${language}`,
      );
    }
  }
});
