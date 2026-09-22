/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { CommentDTO, CommentsPage } from './comments.types';
import { type CommentsStoreDependencies, PostCommentsStore } from './post-comments-store';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const comment = (id: string, changes: Partial<CommentDTO> = {}): CommentDTO => ({
  id,
  postId: 'post',
  authorId: 'viewer',
  author: { id: 'viewer', displayName: '유저', handle: 'user' },
  parentCommentId: null,
  content: id,
  status: 'ACTIVE',
  createdAt: '2026-09-14T00:00:00.000Z',
  updatedAt: '2026-09-14T00:00:00.000Z',
  editedAt: null,
  replyCount: 0,
  reactionCount: 0,
  replies: [],
  reactions: [],
  ...changes,
});
function fixture(
  overrides: Partial<CommentsStoreDependencies> = {},
  initialPage?: CommentsPage,
) {
  let key = 0;
  const dependencies: CommentsStoreDependencies = {
    postId: 'post',
    viewerId: 'viewer',
    isCurrent: () => true,
    read: async () => ({ items: [], cursor: null }),
    create: async (input) =>
      comment('server', {
        content: input.content,
        parentCommentId: input.parentCommentId ?? null,
      }),
    update: async (id, content) => comment(id, { content }),
    remove: async (id) => ({ commentId: id, deletedCommentIds: [id], deletedCount: 1 }),
    react: async () => {},
    report: async () => {},
    withCount: (_delta, request) => request(),
    newKey: () => `mutation-${++key}`,
    ...overrides,
  };
  const store = new PostCommentsStore(dependencies, initialPage);
  store.receiveViewer({ id: 'viewer', displayName: '유저', handle: 'user' });
  return { store, dependencies };
}
it('keeps reply previews separate from real cursor pages and merges duplicate IDs', async () => {
  const calls: Array<{ parentCommentId?: string; cursor?: string | null }> = [];
  const preview = comment('reply1', { parentCommentId: 'root' });
  const { store } = fixture(
    {
      read: async (_signal, options) => {
        calls.push(options);
        return options.cursor
          ? { items: [comment('reply3', { parentCommentId: 'root' })], cursor: null }
          : {
              items: [preview, comment('reply2', { parentCommentId: 'root' })],
              cursor: 'server-next',
            };
      },
    },
    {
      items: [comment('root', { replies: [preview], replyCount: 3 })],
      cursor: 'root-next',
    },
  );
  assert.equal(store.getSnapshot().repliesByParent.root.loaded, false);
  await store.loadReplies('root');
  assert.deepEqual(calls[0], { parentCommentId: 'root', cursor: null });
  assert.deepEqual(
    store.getSnapshot().repliesByParent.root.items.map((item) => item.id),
    ['reply1', 'reply2'],
  );
  await store.loadReplies('root');
  assert.equal(calls[1].cursor, 'server-next');
  assert.deepEqual(
    store.getSnapshot().repliesByParent.root.items.map((item) => item.id),
    ['reply1', 'reply2', 'reply3'],
  );
  assert.equal(store.getSnapshot().repliesByParent.root.hasMore, false);
});
it('renders a create immediately, replaces its ID, and never manufactures a pagination cursor', async () => {
  const result = deferred<CommentDTO>();
  const cursors: unknown[] = [];
  const { store } = fixture(
    {
      create: () => result.promise,
      read: async (_signal, options) => {
        cursors.push(options.cursor);
        return { items: [comment('server')], cursor: null };
      },
    },
    { items: [comment('existing')], cursor: 'server-cursor' },
  );
  const pending = store.create({ content: 'new' });
  assert.equal(store.getSnapshot().comments.at(-1)?.pending, true);
  assert.equal(store.getSnapshot().comments.at(-1)?.author?.displayName, '유저');
  result.resolve(comment('server'));
  assert.equal((await pending)?.id, 'server');
  assert.deepEqual(
    store.getSnapshot().comments.map((item) => item.id),
    ['existing', 'server'],
  );
  await store.loadMore();
  assert.deepEqual(cursors, ['server-cursor']);
  assert.deepEqual(
    store.getSnapshot().comments.map((item) => item.id),
    ['existing', 'server'],
  );
});
it('retains failed create content and reuses the same key when composer resubmits or retries', async () => {
  const keys: string[] = [];
  let fail = true;
  const { store } = fixture(
    {
      create: async (_input, key) => {
        keys.push(key);
        if (fail) throw new Error('offline');
        return comment('server');
      },
    },
    { items: [], cursor: null },
  );
  store.setDraft('draft');
  assert.equal(await store.create({ content: ' hello ' }), null);
  assert.equal(store.getSnapshot().comments[0].failed, true);
  assert.equal(store.getSnapshot().comments[0].content, 'hello');
  assert.equal(store.getSnapshot().draft, 'draft');
  fail = false;
  await store.create({ content: 'hello' });
  assert.deepEqual(keys, ['mutation-1', 'mutation-1']);
  assert.deepEqual(
    store.getSnapshot().comments.map((item) => item.id),
    ['server'],
  );
});
it('deduplicates repeated in-flight create submissions', async () => {
  const result = deferred<CommentDTO>();
  let requests = 0;
  const { store } = fixture({
    create: () => {
      requests++;
      return result.promise;
    },
  });
  const a = store.create({ content: 'same' });
  const b = store.create({ content: 'same' });
  await tick();
  assert.equal(requests, 1);
  assert.equal(store.getSnapshot().comments.length, 1);
  result.resolve(comment('saved'));
  assert.equal((await a)?.id, 'saved');
  assert.equal((await b)?.id, 'saved');
});
it('preserves a later optimistic reaction when the prior request fails', async () => {
  const first = deferred<void>();
  const second = deferred<void>();
  const requests: boolean[] = [];
  const { store } = fixture(
    {
      react: (_id, _kind, selected) => {
        requests.push(selected);
        return requests.length === 1 ? first.promise : second.promise;
      },
    },
    { items: [comment('root')], cursor: null },
  );
  const a = store.toggleReaction('root', 'LIKE');
  const b = store.toggleReaction('root', 'LIKE');
  assert.equal(store.getSnapshot().comments[0].reactionCount, 0);
  await tick();
  assert.deepEqual(requests, [true]);
  first.reject(new Error('lost reply'));
  assert.equal(await a, false);
  await tick();
  assert.deepEqual(requests, [true, false]);
  assert.equal(store.getSnapshot().comments[0].reactionCount, 0);
  second.resolve();
  assert.equal(await b, true);
});
it('rolls back a root deletion with its replies, and reconciles the actual server deletion count', async () => {
  const root = comment('root', {
    replyCount: 9,
    replies: [comment('reply', { parentCommentId: 'root' })],
  });
  const result = deferred<{
    commentId: string;
    deletedCommentIds: string[];
    deletedCount: number;
  }>();
  const deltas: Array<number | { absolute: number }> = [];
  const { store } = fixture(
    {
      remove: () => result.promise,
      withCount: async (delta, request, reconcile) => {
        deltas.push(delta);
        const response = await request();
        if (reconcile) deltas.push(reconcile(response));
        return response;
      },
    },
    { items: [root], cursor: null },
  );
  const pending = store.remove('root');
  assert.equal(store.getSnapshot().comments.length, 0);
  result.resolve({
    commentId: 'root',
    deletedCommentIds: ['root', 'reply'],
    deletedCount: 2,
  });
  assert.equal(await pending, true);
  assert.deepEqual(deltas, [-10, -2]);
  const second = fixture(
    {
      remove: async () => {
        throw new Error('failed');
      },
    },
    { items: [root], cursor: null },
  ).store;
  assert.equal(await second.remove('root'), false);
  assert.equal(second.getSnapshot().comments[0].replyCount, 9);
  assert.equal(second.getSnapshot().repliesByParent.root.items[0].id, 'reply');
});
it('ignores stale query entities after an edit committed during the request', async () => {
  const result = deferred<CommentsPage>();
  const { store } = fixture(
    { read: () => result.promise },
    { items: [comment('root')], cursor: null },
  );
  const reading = store.refresh();
  await store.update('root', 'edited');
  result.resolve({ items: [comment('root', { content: 'old' })], cursor: null });
  await reading;
  assert.equal(store.getSnapshot().comments[0].content, 'edited');
});
it('does not resurrect comments or drafts after a session reset with a late response', async () => {
  const result = deferred<CommentDTO>();
  let current = true;
  const { store } = fixture({ create: () => result.promise, isCurrent: () => current });
  const pending = store.create({ content: 'private' });
  await tick();
  store.setDraft('private draft');
  current = false;
  store.reset();
  result.resolve(comment('late'));
  assert.equal(await pending, null);
  assert.equal(store.getSnapshot().comments.length, 0);
  assert.equal(store.getSnapshot().draft, '');
});
it('preserves item collection references while typing a draft or changing composer mode', () => {
  const { store } = fixture({}, { items: [comment('root')], cursor: null });
  const before = store.getSnapshot();
  store.setDraft('typing');
  store.setMode({ type: 'reply', commentId: 'root' });
  assert.equal(store.getSnapshot().comments, before.comments);
  assert.equal(store.getSnapshot().repliesByParent, before.repliesByParent);
});
it('anonymous reads work but mutations never start or change counts', async () => {
  let mutations = 0;
  const { store } = fixture({
    viewerId: null,
    create: async () => {
      mutations++;
      return comment('root');
    },
  });
  await store.ensureLoaded();
  assert.equal(store.getSnapshot().status, 'success');
  assert.equal(await store.create({ content: 'anonymous' }), null);
  assert.equal(mutations, 0);
});

it('clears the retained failed draft after retry success but preserves new typing during retry', async () => {
  let fail = true;
  const result = deferred<CommentDTO>();
  const { store } = fixture({
    create: async () => {
      if (fail) throw new Error('offline');
      return result.promise;
    },
  });
  store.setDraft('hello');
  await store.create({ content: 'hello' });
  const localId = store.getSnapshot().comments[0].id;
  fail = false;
  const retry = store.retryCreate(localId);
  store.setDraft('new draft');
  result.resolve(comment('server'));
  await retry;
  assert.equal(store.getSnapshot().draft, 'new draft');
  let failedAgain = true;
  const other = fixture({
    create: async () => {
      if (failedAgain) throw new Error('offline');
      return comment('server');
    },
  }).store;
  other.setDraft('hello');
  await other.create({ content: 'hello' });
  failedAgain = false;
  await other.retryCreate(other.getSnapshot().comments[0].id);
  assert.equal(other.getSnapshot().draft, '');
});

it('removes cached rows when a repeated DELETE confirms deletion with zero newly deleted rows', async () => {
  const root = comment('root', {
    replyCount: 1,
    replies: [comment('child', { parentCommentId: 'root' })],
  });
  const { store } = fixture(
    {
      remove: async (id) => ({
        commentId: id,
        deletedCommentIds: [],
        deletedCount: 0,
        postCommentCount: 0,
      }),
    },
    { items: [root], cursor: null },
  );
  assert.equal(await store.remove('root'), true);
  assert.equal(store.getSnapshot().comments.length, 0);
  assert.equal(store.getSnapshot().repliesByParent.root, undefined);
});

it('does not render both temporary and server IDs when GET sees a create before POST acknowledgement', async () => {
  const created = deferred<CommentDTO>();
  const read = deferred<CommentsPage>();
  const { store } = fixture({ create: () => created.promise, read: () => read.promise });
  const loading = store.ensureLoaded();
  const saving = store.create({ content: 'new' });
  await tick();
  read.resolve({ items: [comment('server', { content: 'new' })], cursor: null });
  await tick();
  assert.equal(store.getSnapshot().comments.length, 1);
  assert.equal(store.getSnapshot().comments[0].pending, true);
  created.resolve(comment('server', { content: 'new' }));
  await saving;
  await loading;
  assert.deepEqual(
    store.getSnapshot().comments.map((item) => item.id),
    ['server'],
  );
});

it('reconciles a reply retry to the authoritative parent count after a lost create response', async () => {
  let attempts = 0;
  const { store } = fixture(
    {
      create: async () => {
        attempts++;
        if (attempts === 1) throw new Error('lost response');
        return comment('saved-reply', {
          parentCommentId: 'root',
          parentReplyCount: 7,
          postCommentCount: 8,
        });
      },
    },
    { items: [comment('root', { replyCount: 7 })], cursor: null },
  );
  assert.equal(await store.create({ content: 'reply', parentCommentId: 'root' }), null);
  assert.equal(store.getSnapshot().comments[0].replyCount, 7);
  await store.retryCreate(store.getSnapshot().repliesByParent.root.items[0].id);
  assert.equal(store.getSnapshot().comments[0].replyCount, 7);
  assert.equal(store.getSnapshot().repliesByParent.root.items[0].id, 'saved-reply');
});

it('does not overwrite the confirmed parent count with a GET started during reply creation', async () => {
  const created = deferred<CommentDTO>();
  const read = deferred<CommentsPage>();
  const { store } = fixture(
    { create: () => created.promise, read: () => read.promise },
    { items: [comment('root', { replyCount: 3 })], cursor: null },
  );
  const saving = store.create({ content: 'reply', parentCommentId: 'root' });
  const loading = store.refresh();
  read.resolve({ items: [comment('root', { replyCount: 3 })], cursor: null });
  await tick();
  created.resolve(
    comment('saved-reply', { parentCommentId: 'root', parentReplyCount: 4 }),
  );
  await saving;
  await loading;
  assert.equal(store.getSnapshot().comments[0].replyCount, 4);
  assert.equal(store.getSnapshot().repliesByParent.root.items[0].id, 'saved-reply');
});

it('does not restore the old parent count or child from a GET started during reply deletion', async () => {
  const removed = deferred<{
    commentId: string;
    deletedCommentIds: string[];
    deletedCount: number;
  }>();
  const read = deferred<CommentsPage>();
  const child = comment('child', { parentCommentId: 'root' });
  const root = comment('root', { replyCount: 1, replies: [child] });
  const { store } = fixture(
    { remove: () => removed.promise, read: () => read.promise },
    { items: [root], cursor: null },
  );
  const deleting = store.remove('child');
  const loading = store.refresh();
  removed.resolve({ commentId: 'child', deletedCommentIds: ['child'], deletedCount: 1 });
  await deleting;
  read.resolve({ items: [root], cursor: null });
  await loading;
  assert.equal(store.getSnapshot().comments[0].replyCount, 0);
  assert.equal(store.getSnapshot().repliesByParent.root.items.length, 0);
});
