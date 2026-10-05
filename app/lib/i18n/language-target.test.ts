import assert from 'node:assert/strict';
import test from 'node:test';

import { getLanguageTargetPath, getPostLanguageTarget } from './language-target';

const post = {
  id: 'post',
  lang: 'ko',
  title: '원문',
  previewText: '설명',
  i18n: { title: { en: 'Original' }, previewText: { en: 'Description' } },
};

test('language choices retain public route and legal page state', () => {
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

test('post language choices link only eligible translations or a neutral original fallback', () => {
  assert.equal(
    getLanguageTargetPath('/posts/post/ko#comment', 'en', post),
    '/posts/post/en#comment',
  );
  assert.equal(getLanguageTargetPath('/posts/post/en', 'ko', post), '/posts/post/ko');
  assert.equal(getLanguageTargetPath('/posts/post/en', 'ja', post), '/posts/post');
  assert.equal(getLanguageTargetPath('/posts/post/edit', 'ja', post), '/posts/post/edit');
  assert.equal(
    getLanguageTargetPath('//evil.example/terms', 'ko'),
    '//evil.example/terms',
  );
});

test('language links read the actual streamed detail loader envelope', () => {
  const loader = {
    postId: 'post',
    page: {
      items: [post],
      resources: { paywallsByPostId: { post: {} } },
      fetchedAt: 123,
    },
  };
  const target = getPostLanguageTarget(loader);
  assert.equal(target?.post, post);
  assert.equal(target?.options.now, 123);
  assert.equal(
    getLanguageTargetPath('/posts/post/ko', 'en', target?.post, target?.options),
    '/posts/post/en',
  );
  assert.equal(getPostLanguageTarget(undefined), undefined);
  assert.equal(
    getPostLanguageTarget({ page: Promise.resolve({ items: [post] }) }),
    undefined,
  );
  assert.equal(getPostLanguageTarget({ page: { items: [] } }), undefined);
});

test('language targets include locked metadata and accessible body translations when evaluating premium gates', () => {
  const freeGate = {
    scope: 'POST',
    freeUnlockEnabled: true,
    freeUnlockAt: '2000-01-01T00:00:00Z',
    i18nByBlockId: { shared: { content: { en: 'Accessible translation' } } },
  };
  const paidGate = { scope: 'POST', freeUnlockEnabled: false };
  const premium = {
    ...post,
    accessMode: 'PREMIUM',
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'body',
            type: 'paragraph',
            content: [{ type: 'text', text: '유료 본문' }],
          },
        ],
      },
    },
  };
  const target = getPostLanguageTarget({
    page: {
      items: [premium],
      resources: {
        paywallsByPostId: { post: { free: freeGate } },
        lockedPaywallsByPostId: { post: { paid: paidGate, free: { scope: 'POST' } } },
      },
      fetchedAt: Date.parse('2026-01-01T00:00:00Z'),
    },
  });
  assert.deepEqual(target?.options.paywallsByKey, { paid: paidGate, free: freeGate });
  assert.equal(
    getLanguageTargetPath('/posts/post/ko', 'en', target?.post, target?.options),
    '/posts/post/en',
    'a single free gate must not expose the untranslated premium body when another gate remains paid',
  );
  const allFree = { ...target?.options, paywallsByKey: { free: freeGate } };
  assert.equal(
    getLanguageTargetPath('/posts/post/ko', 'en', premium, allFree),
    '/posts/post',
    'when every gate is free, the public untranslated body prevents an English page',
  );
});
