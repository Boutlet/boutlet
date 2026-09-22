import assert from 'node:assert/strict';
import test from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import {
  consumePostDetailReload,
  forcePostDetailReload,
  postDetailKey,
  toPostDetailPage,
} from './post-detail';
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
    postDetailKey({ viewerId: null, language: 'ko' }, 'post').slice(0, 2),
    ['lists', 'posts'],
  );
});
test('missing or mismatched detail cannot seed another post cache', () => {
  assert.throws(() => toPostDetailPage({ post: null }, 'post'));
  assert.throws(() => toPostDetailPage({ post: { id: 'other' } }, 'post'));
});

test('detail revalidation bypasses the old locale cache once and stays isolated per client', () => {
  const current = new QueryClient();
  const other = new QueryClient();
  assert.equal(consumePostDetailReload(current), false);
  forcePostDetailReload(current);
  assert.equal(consumePostDetailReload(other), false);
  assert.equal(consumePostDetailReload(current), true);
  assert.equal(consumePostDetailReload(current), false);
  assert.notDeepEqual(
    postDetailKey({ viewerId: null, language: 'en' }, 'post'),
    postDetailKey({ viewerId: null, language: 'ko' }, 'post'),
  );
});
