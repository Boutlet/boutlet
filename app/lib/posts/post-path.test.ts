import assert from 'node:assert/strict';
import test from 'node:test';

import { getPostEditPath, getPostPath } from '~/lib/utils';

test('post paths use only the encoded post id and optional language', () => {
  const post = { id: 'post/id' };

  assert.equal(getPostPath(post), '/posts/post%2Fid');
  assert.equal(getPostPath(post, 'en-US'), '/posts/post%2Fid/en-US');
  assert.equal(getPostEditPath(post), '/posts/post%2Fid/edit');
});
