import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { ReactionKind } from '@prisma/client';
import { renderToStaticMarkup } from 'react-dom/server';

import PostItemActions from './post-item-actions';

it('shows the total of all reactions beside only the leading kinds and uses reads rather than impressions', () => {
  const reactions = (
    [
      'FIRE',
      'FIRE',
      'FIRE',
      'FIRE',
      'FIRE',
      'LIKE',
      'LIKE',
      'LIKE',
      'LIKE',
      'LOVE',
      'LOVE',
      'LOVE',
      'WOW',
      'WOW',
    ] as ReactionKind[]
  ).map((kind, index) => ({ kind, userId: `user-${index}` }));
  const post = {
    commentCount: 18,
    reactionCount: 14,
    readCount: 2400,
    viewCount: 99000,
    bookmarkCount: 3,
    reactions,
  };
  const html = renderToStaticMarkup(<PostItemActions post={post} />);
  assert.match(html, /aria-label="댓글 18개"/);
  assert.match(html, /aria-label="반응 14개"/);
  assert.match(html, /aria-label="조회수 2,400회"/);
  assert.match(html, /aria-label="북마크 3개"/);
  assert.match(html, />2\.4k</);
  assert.doesNotMatch(html, /❤️|😮|99k|99,000/);
  assert.ok(html.indexOf('🔥') < html.indexOf('👍'));
});

it('keeps zero reads visible and hides the other zero counts without unmounting them', () => {
  const html = renderToStaticMarkup(
    <PostItemActions
      post={{
        commentCount: 0,
        reactionCount: 0,
        readCount: 0,
        bookmarkCount: 0,
        reactions: [],
      }}
    />,
  );
  assert.match(html, /aria-label="조회수 0회"/);
  assert.match(html, /aria-label="반응 추가"/);
  const counts = html.match(/<span[^>]*data-slot="animated-count"[^>]*>/g) ?? [];
  assert.equal(counts.length, 4);
  assert.equal(counts.filter((count) => /class="[^"]*\bhidden\b/.test(count)).length, 3);
});
