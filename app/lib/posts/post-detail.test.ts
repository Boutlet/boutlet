import assert from 'node:assert/strict';
import test from 'node:test';

import { postDetailKey, toPostDetailPage } from './post-detail';
test('detail resources use the same one-page post cache as feed actions', () => {
  const result = toPostDetailPage(
    {
      post: { id: 'post' },
      codeHtmlsById: { code: 'html' },
      paywallsByKey: { locked: { id: 'wall' } },
    },
    'post',
  );
  assert.equal(result.nextCursor, null);
  assert.deepEqual(result.resources.codeHtmlsByPostId, { post: { code: 'html' } });
  assert.deepEqual(result.resources.paywallsByPostId, {
    post: { locked: { id: 'wall' } },
  });
  assert.deepEqual(
    postDetailKey({ viewerId: null, language: 'ko', theme: 'dark' }, 'post').slice(0, 2),
    ['lists', 'posts'],
  );
});
test('missing or mismatched detail cannot seed another post cache', () => {
  assert.throws(() => toPostDetailPage({ post: null }, 'post'));
  assert.throws(() => toPostDetailPage({ post: { id: 'other' } }, 'post'));
});
