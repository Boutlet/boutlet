import assert from 'node:assert/strict';
import { it } from 'node:test';

import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { getPostContinuation } from './post-continuation';

it('routes Bout/Mission to participation and Signal/ordinary Posts to isolated quote composition', () => {
  for (const role of ['bout', 'mission', 'signal', 'standard'] as const) {
    const post = createPostCardFixture(role, 'NOTE');
    const action = getPostContinuation(post);
    assert.ok(action);
    assert.equal(action.postId, post.id);
    const url = new URL(action.path, 'https://example.test');
    if (role === 'bout' || role === 'mission') {
      assert.equal(action.kind, 'signal');
      assert.equal(url.pathname, '/compose/signal');
      assert.equal(url.searchParams.get('boutId'), post.boutContext!.topic.id);
      assert.equal(
        url.searchParams.get('missionId'),
        role === 'mission' ? post.boutContext!.mission!.id : null,
      );
    } else {
      assert.equal(action.kind, 'quote');
      assert.equal(url.pathname, '/compose/quote');
      assert.equal(url.searchParams.get('quotePostId'), post.id);
      assert.equal(url.searchParams.has('boutId'), false);
    }
  }
});
it('never turns malformed participation metadata into an ordinary quote', () => {
  const post = createPostCardFixture('mission', 'NOTE');
  assert.equal(
    getPostContinuation({
      ...post,
      boutContext: { ...post.boutContext!, mission: null },
    }),
    null,
  );
  assert.equal(getPostContinuation({ boutContext: null }), null);
});
