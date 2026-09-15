import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  collectAllAccessibleFileIdsFromPost,
  collectDisplayFileIdsFromPost,
} from './build-post-paywall-bundle';

it('includes a standalone article cover in list and refreshed detail files', () => {
  const post = {
    id: 'article',
    thumbnailFileId: 'cover',
    document: { structure: { version: 1, blocks: [] } },
  };
  assert.deepEqual(collectAllAccessibleFileIdsFromPost(post), ['cover']);
  assert.deepEqual(
    collectDisplayFileIdsFromPost({ originalPost: post, accessiblePost: post }),
    ['cover'],
  );
  assert.deepEqual(
    collectDisplayFileIdsFromPost({ originalPost: post, accessiblePost: null }),
    [],
  );
});

it('deduplicates covers already used by the document and handles posts without a cover', () => {
  const post = {
    id: 'article',
    thumbnailFileId: 'cover',
    document: {
      structure: {
        version: 1,
        blocks: [{ id: 'image', type: 'image', fileId: 'cover' }],
      },
    },
  };
  assert.deepEqual(collectAllAccessibleFileIdsFromPost(post), ['cover']);
  assert.deepEqual(
    collectAllAccessibleFileIdsFromPost({ id: 'plain', thumbnailFileId: null }),
    [],
  );
});
