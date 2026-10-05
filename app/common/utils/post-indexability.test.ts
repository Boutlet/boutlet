import assert from 'node:assert/strict';
import test from 'node:test';

import { isPublicIndexablePost } from './post-indexability';

const publicPost = {
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  publishedAt: '2026-10-01',
  deletedAt: null,
  author: { isActive: true, deletedAt: null },
  channel: null,
};
const publicChannel = {
  status: 'ACTIVE',
  visibility: 'PUBLIC',
  linkOnly: false,
  deletedAt: null,
};

test('only anonymously published active public posts are indexable', () => {
  assert.equal(isPublicIndexablePost(publicPost), true);
  for (const change of [
    { status: 'DRAFT' },
    { visibility: 'PRIVATE' },
    { visibility: 'UNLISTED' },
    { publishedAt: null },
    { deletedAt: '2026-10-02' },
    { author: { isActive: false } },
    { author: { isActive: true, deletedAt: '2026-10-02' } },
  ]) {
    assert.equal(isPublicIndexablePost({ ...publicPost, ...change }), false);
  }
});
test('link-only, private, deleted or inactive channels are excluded consistently', () => {
  assert.equal(isPublicIndexablePost({ ...publicPost, channel: publicChannel }), true);
  assert.equal(
    isPublicIndexablePost({
      ...publicPost,
      channel: { ...publicChannel, visibility: 'SYSTEM' },
    }),
    true,
  );
  for (const change of [
    { status: 'DELETED' },
    { status: 'SUSPENDED' },
    { visibility: 'PRIVATE' },
    { linkOnly: true },
    { deletedAt: '2026-10-02' },
  ]) {
    assert.equal(
      isPublicIndexablePost({ ...publicPost, channel: { ...publicChannel, ...change } }),
      false,
    );
  }
});
