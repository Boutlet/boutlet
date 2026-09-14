import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { ReactionKind } from '@prisma/client';
import { renderToStaticMarkup } from 'react-dom/server';

import PostItemActions from './post-item-actions';

it('shows the total of all reactions beside only the leading kinds and uses impressions rather than reads', () => {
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
    readCount: 99000,
    viewCount: 2400,
    bookmarkCount: 3,
    reactions,
  };
  const html = renderToStaticMarkup(<PostItemActions post={post} language="en" />);
  assert.match(html, /aria-label="댓글 18개"/);
  assert.match(html, /aria-label="반응 14개"/);
  assert.match(html, /aria-label="조회수 2,400회"/);
  assert.match(html, /aria-label="북마크"/);
  assert.match(html, /aria-description="3개"/);
  assert.match(html, />2\.4k</);
  assert.doesNotMatch(html, /❤️|😮|99k|99,000/);
  assert.ok(html.indexOf('🔥') < html.indexOf('👍'));
});

it('keeps zero views visible and hides the other zero counts without unmounting them', () => {
  const html = renderToStaticMarkup(
    <PostItemActions
      language="en"
      post={{
        commentCount: 0,
        reactionCount: 0,
        viewCount: 0,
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

it('formats every count with the requested locale during SSR without cross-request leakage', () => {
  const post = {
    commentCount: 1_100,
    reactionCount: 41_000,
    viewCount: 123_456_789,
    bookmarkCount: 1_234_567_890_123,
    reactions: [],
  };
  for (const language of ['ko', 'en', 'ko', 'en']) {
    const html = renderToStaticMarkup(
      <PostItemActions post={post} language={language} />,
    );
    const expected =
      language === 'ko'
        ? ['1.1천', '4.1만', '1.2억', '1.2조']
        : ['1.1k', '41k', '123.5m', '1.2t'];
    for (const text of expected) assert.ok(html.includes(`>${text}<`), text);
    assert.match(html, /aria-label="조회수 123,456,789회"/);
    assert.doesNotMatch(html, /transform:|opacity:/);
  }
});

it('shows a projected impression immediately without changing the loader post', () => {
  const post = {
    commentCount: 0,
    reactionCount: 0,
    viewCount: 0,
    bookmarkCount: 0,
    reactions: [],
  };
  const html = renderToStaticMarkup(
    <PostItemActions post={post} language="ko" viewCount={1} />,
  );
  assert.match(html, /aria-label="조회수 1회"/);
  assert.match(html, />1</);
  assert.equal(post.viewCount, 0);
});
