import assert from 'node:assert/strict';
import test from 'node:test';

import { getLanguageTargetPath } from './language-target';

test('document language selection preserves the document and query without stale translated anchors', () => {
  assert.equal(
    getLanguageTargetPath('/docs/en/overview#social', 'ko'),
    '/docs/ko/overview',
  );
  assert.equal(
    getLanguageTargetPath('/docs/ja/search?q=Signal', 'en'),
    '/docs/en/search?q=Signal',
  );
  assert.equal(
    getLanguageTargetPath('/docs/ko/participation/signals', 'ja'),
    '/docs/ja/participation/signals',
  );
  assert.equal(getLanguageTargetPath('/docs/ko/overview', 'fr'), '/docs/ko/overview');
});

test('global language settings retain public route and legal page state', () => {
  assert.equal(
    getLanguageTargetPath('/ja/explore?q=test#results', 'ko'),
    '/explore?q=test#results',
  );
  assert.equal(getLanguageTargetPath('/terms/en', 'ja'), '/terms');
  assert.equal(getLanguageTargetPath('/privacy?ref=footer', 'ko'), '/privacy?ref=footer');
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

test('home language selection goes directly to the selected locale and retains navigation state', () => {
  for (const path of ['/', '/en', '/ja/', '/KO?sort=latest#feed']) {
    for (const language of ['en', 'ja', 'ko']) {
      const suffix = path.includes('?') ? '?sort=latest#feed' : '';
      assert.equal(getLanguageTargetPath(path, language), `/${language}${suffix}`);
    }
  }
  assert.equal(getLanguageTargetPath('/enough', 'ko'), '/enough');
  assert.equal(getLanguageTargetPath('/en/unknown', 'ko'), '/en/unknown');
});

test('footer language settings navigate to the selected home without carrying page state', () => {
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

test('Outlet language selection keeps the neutral catalog or library and its state', () => {
  assert.equal(
    getLanguageTargetPath('/outlet/library?category=ai#cards', 'ko'),
    '/outlet/library?category=ai#cards',
  );
  assert.equal(
    getLanguageTargetPath('/ko/outlet?q=writer#cards', 'ja'),
    '/outlet?q=writer#cards',
  );
  assert.equal(getLanguageTargetPath('/en/outlet/library', 'ko'), '/outlet/library');
  assert.equal(
    getLanguageTargetPath('/posts/post#paywall-part', 'ja'),
    '/posts/post#paywall-part',
  );
});
