import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { CommentDTO, PostCommentsController } from '~/lib/posts/comments';

import { CommentBody } from './comment-body';
import { CommentComposer } from './comment-composer';
import {
  commentLength,
  commentPermissions,
  getCommentReactions,
  parseCommentMentions,
  rememberPendingReplyThreads,
} from './comment-utils';
import { PostCommentsList } from './post-comments-list';
import { PostCommentsProvider } from './post-comments-provider';

const author = {
  id: 'alice',
  displayName: '앨리스',
  handle: 'alice',
  currentAvatar: null,
};
const comment: CommentDTO = {
  id: 'comment-1',
  postId: 'post-1',
  authorId: 'alice',
  parentCommentId: null,
  author,
  content: '안녕하세요 @{bob} <script>alert(1)</script>',
  status: 'ACTIVE',
  createdAt: '2026-09-14T00:00:00.000Z',
  updatedAt: '2026-09-14T00:00:00.000Z',
  editedAt: null,
  replyCount: 2,
  reactionCount: 3,
  reactions: [
    { userId: 'alice', kind: 'LIKE' },
    { userId: 'bob', kind: 'LIKE' },
    { userId: 'bob', kind: 'INSIGHTFUL' },
  ],
  replies: [],
};
const reply: CommentDTO = {
  ...comment,
  id: 'reply-1',
  parentCommentId: 'comment-1',
  content: '첫 답글',
  replyCount: 0,
  reactionCount: 0,
  reactions: [],
};
function renderComments(
  items: CommentDTO[],
  viewer: typeof author | null = null,
  composer = false,
  controller?: PostCommentsController,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  try {
    return renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PostCommentsProvider
          postId="post-1"
          scope={{ viewerId: viewer?.id ?? null, language: 'ko' }}
          viewer={viewer}
          initialPage={{ items, cursor: null }}
          controller={controller}
        >
          {composer ? <CommentComposer hidden /> : <PostCommentsList autoLoad={false} />}
        </PostCommentsProvider>
      </QueryClientProvider>,
    );
  } finally {
    client.clear();
  }
}
test('400 character validation counts Unicode code points and mention markup', () => {
  assert.equal(commentLength('👍'.repeat(400)), 400);
  assert.equal(commentLength('👍'.repeat(401)), 401);
  assert.equal(commentLength('@{alice}'), 8);
  assert.equal(commentLength('안녕'), 2);
});
test('mentions retain plain text and parse the existing server markup', () => {
  assert.deepEqual(parseCommentMentions('안녕 @{alice}!'), [
    { text: '안녕 ', handle: null },
    { text: '@alice', handle: 'alice' },
    { text: '!', handle: null },
  ]);
  assert.deepEqual(parseCommentMentions('@{two words}'), [
    { text: '@{two words}', handle: null },
  ]);
});
test('comment body escapes user HTML and safely encodes mention paths', () => {
  const html = renderToStaticMarkup(
    createElement(CommentBody, { content: '<script>alert(1)</script> @{a/b}' }),
  );
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('href="/@a%2Fb"'));
});
test('own comments and replies offer edit and delete without report', () => {
  for (const item of [comment, reply]) {
    assert.deepEqual(commentPermissions(item, { id: 'alice' }), {
      edit: true,
      remove: true,
      report: false,
    });
  }
});
test('other comments and replies offer report only for regular and post-author viewers', () => {
  for (const item of [comment, reply]) {
    for (const viewer of [{ id: 'bob' }, { id: 'post-author' }, null]) {
      assert.deepEqual(commentPermissions(item, viewer), {
        edit: false,
        remove: false,
        report: true,
      });
    }
  }
});
test('reaction summary counts each kind and preserves viewer toggles', () => {
  const summary = getCommentReactions(comment, 'alice');
  assert.deepEqual(summary.selected, ['LIKE']);
  assert.deepEqual(summary.counts, [
    { kind: 'LIKE', count: 2 },
    { kind: 'INSIGHTFUL', count: 1 },
  ]);
});
test('initial loader comments render during SSR without an effect or fallback skeleton', () => {
  const html = renderComments([{ ...comment, replies: [reply] }]);
  assert.ok(html.includes('앨리스'));
  assert.ok(html.includes('첫 답글'));
  assert.ok(html.includes('답글 1개 더 보기'));
  assert.ok(!html.includes('댓글 불러오는 중'));
  assert.ok(!html.includes('아직 댓글이 없어요'));
  assert.ok(!html.includes('<script>'));
});
test('initial embedded replies show only the first reply and count the remaining replies', () => {
  const second = { ...reply, id: 'reply-2', content: '두 번째 답글' };
  const third = { ...reply, id: 'reply-3', content: '세 번째 답글' };
  const html = renderComments([
    { ...comment, replyCount: 3, replies: [reply, second, third] },
  ]);
  assert.ok(html.includes('첫 답글'));
  assert.ok(!html.includes('두 번째 답글'));
  assert.ok(!html.includes('세 번째 답글'));
  assert.ok(html.includes('답글 2개 더 보기'));
});
test('a new provider keeps cached reply pages collapsed with the full remaining count', () => {
  const cachedReplies = [
    reply,
    { ...reply, id: 'reply-2', content: '캐시된 두 번째 답글' },
    { ...reply, id: 'reply-3', content: '캐시된 세 번째 답글' },
  ];
  const unexpectedAction = () => {
    throw new Error('Static rendering must not invoke comment actions');
  };
  for (const hasMore of [false, true]) {
    const root = { ...comment, replyCount: hasMore ? 5 : 3, replies: [reply] };
    const controller: PostCommentsController = {
      comments: [root],
      status: 'success',
      error: null,
      mutationError: null,
      hasMore: false,
      loadingMore: false,
      repliesByParent: {
        [root.id]: {
          items: cachedReplies,
          status: 'success',
          error: null,
          hasMore,
          loadingMore: false,
          loaded: true,
        },
      },
      draft: '',
      mode: { type: 'create' },
      loadMore: unexpectedAction,
      loadReplies: unexpectedAction,
      create: unexpectedAction,
      update: unexpectedAction,
      remove: unexpectedAction,
      toggleReaction: unexpectedAction,
      report: unexpectedAction,
      refresh: unexpectedAction,
      retryCreate: unexpectedAction,
      discardFailedCreate: unexpectedAction,
      setDraft: unexpectedAction,
      setMode: unexpectedAction,
      clearMutationError: unexpectedAction,
    };
    const html = renderComments([root], null, false, controller);
    assert.ok(html.includes('첫 답글'));
    assert.ok(!html.includes('캐시된 두 번째 답글'));
    assert.ok(!html.includes('캐시된 세 번째 답글'));
    assert.ok(html.includes(`답글 ${root.replyCount - 1}개 더 보기`));
  }
});
test('successful empty page renders empty UI during SSR', () => {
  assert.ok(renderComments([]).includes('아직 댓글이 없어요'));
});
test('hidden detail composer is removed from keyboard navigation via hidden attribute', () => {
  const html = renderComments([], null, true);
  assert.match(html, /<form hidden=""/);
  assert.ok(html.includes('로그인하고 댓글을 남겨보세요'));
});

test('authenticated composer renders a labeled mentions input during SSR', () => {
  const html = renderComments([], author, true);
  assert.ok(html.includes('aria-label="댓글 내용"'));
  assert.ok(html.includes('0/400'));
});

test('a new pending reply is rendered immediately after the first collapsed preview', () => {
  const pending = {
    ...reply,
    id: 'pending-reply',
    content: '즉시 보여야 하는 새 답글',
    pending: true,
  };
  const html = renderComments(
    [{ ...comment, replyCount: 3, replies: [reply, pending] }],
    author,
  );
  assert.ok(html.includes('즉시 보여야 하는 새 답글'));
  assert.ok(html.includes('보내는 중'));
});
test('a failed reply remains visible and exposes retry without expanding manually', () => {
  const failed = {
    ...reply,
    id: 'failed-reply',
    content: '재시도할 답글',
    failed: true,
    error: '연결 실패',
  };
  const html = renderComments([{ ...comment, replies: [reply, failed] }], author);
  assert.ok(html.includes('재시도할 답글'));
  assert.ok(html.includes('다시 보내기'));
});
test('pending to confirmed reply preserves expansion even after composer mode resets', () => {
  const pending = { ...reply, id: 'local-reply', pending: true };
  const expanded = rememberPendingReplyThreads(new Set(), [comment], {
    [comment.id]: { items: [reply, pending] },
  });
  assert.ok(expanded.has(comment.id));
  const confirmed = { ...pending, id: 'server-reply', pending: false };
  const afterConfirmation = rememberPendingReplyThreads(expanded, [comment], {
    [comment.id]: { items: [reply, confirmed] },
  });
  assert.strictEqual(afterConfirmation, expanded);
  assert.ok(afterConfirmation.has(comment.id));
  const untouched = new Set<string>();
  assert.strictEqual(
    rememberPendingReplyThreads(untouched, [comment], {
      [comment.id]: { items: [reply] },
    }),
    untouched,
  );
});
