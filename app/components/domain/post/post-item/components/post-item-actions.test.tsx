import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { ReactionKind } from '@prisma/client';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';
import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import PostItemActions from './post-item-actions';

function renderActions(element: ReactNode) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="ko">{element}</UiLocaleProvider>,
  );
}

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
  const html = renderActions(
    <PostItemActions post={post} language="en" viewCount={post.viewCount} />,
  );
  assert.match(html, /aria-label="댓글 18개"/);
  assert.match(html, /aria-label="반응 14개"/);
  assert.match(html, /aria-label="조회수 2,400회"/);
  assert.match(html, /aria-label="북마크"/);
  assert.match(html, /aria-description="3개"/);
  assert.match(html, />2\.4k</);
  assert.doesNotMatch(html, /😮|99k|99,000/);
  assert.ok(html.indexOf('🔥') < html.indexOf('👍'));
  assert.ok(html.indexOf('👍') < html.indexOf('❤️'));
});

it('keeps zero views visible and hides the other zero counts without unmounting them', () => {
  const html = renderActions(
    <PostItemActions
      language="en"
      viewCount={0}
      post={{
        commentCount: 0,
        reactionCount: 0,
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
    const html = renderActions(
      <PostItemActions post={post} language={language} viewCount={post.viewCount} />,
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
  const html = renderActions(<PostItemActions post={post} language="ko" viewCount={1} />);
  assert.match(html, /aria-label="조회수 1회"/);
  assert.match(html, />1</);
  assert.equal(post.viewCount, 0);
});

it('places the continuing-thread menu immediately before bookmarks for every post role in feed and detail', () => {
  for (const role of ['bout', 'mission', 'signal', 'standard'] as const) {
    const post = createPostCardFixture(role, 'NOTE');
    for (const size of ['sm', 'lg'] as const) {
      const html = renderActions(
        <PostItemActions post={post} language="ko" size={size} />,
      );
      assert.match(html, new RegExp(`data-post-actions-size="${size}"`));
      const trailing = html.slice(html.indexOf('data-slot="post-actions-trailing"'));
      assert.match(trailing, /aria-label="북마크"/);
      {
        assert.match(trailing, /data-post-thread-trigger="true"/);
        assert.match(trailing, /aria-label="이어가기"/);
        assert.match(trailing, /aria-haspopup="menu"/);
        assert.match(trailing, /aria-expanded="false"/);
        assert.ok(
          trailing.indexOf('data-post-thread-trigger="true"') <
            trailing.indexOf('aria-label="북마크"'),
        );
      }
    }
  }
});

it('uses connected post counts independently of Signal totals and keeps zero accessible', () => {
  const fixture = createPostCardFixture('bout', 'NOTE');
  for (const count of [0, 1200]) {
    const post = {
      ...fixture,
      boutContext: {
        ...fixture.boutContext!,
        connectedPostCount: count,
        signalCount: 99,
      },
    };
    const html = renderActions(<PostItemActions post={post} language="en" />);
    assert.match(
      html,
      new RegExp(`aria-description="연결된 포스트 ${count.toLocaleString('en')}개"`),
    );
    const trigger = html.match(
      /<button[^>]*data-post-thread-trigger="true"[^>]*>.*?<\/button>/s,
    )?.[0];
    assert.ok(trigger);
    if (count === 0) assert.match(trigger, /class="[^"]*\bhidden\b/);
    else assert.match(trigger, />1\.2k</);
    assert.doesNotMatch(trigger, />99</);
  }
});

it('does not expose a participation menu for incomplete Bout or Mission targets', () => {
  for (const role of ['bout', 'mission'] as const) {
    const fixture = createPostCardFixture(role, 'NOTE');
    const context = {
      ...fixture.boutContext!,
      topic: { ...fixture.boutContext!.topic, id: '' },
    };
    const html = renderActions(
      <PostItemActions post={{ ...fixture, boutContext: context }} language="ko" />,
    );
    assert.doesNotMatch(html, /data-post-thread-trigger="true"/);
  }
});

it('uses the universal direct quote count for normal and Signal posts', () => {
  for (const role of ['standard', 'signal'] as const) {
    const fixture = createPostCardFixture(role, 'NOTE');
    const html = renderActions(
      <PostItemActions post={{ ...fixture, connectedPostCount: 7 }} language="ko" />,
    );
    assert.match(html, /aria-description="연결된 포스트 7개"/);
  }
});
