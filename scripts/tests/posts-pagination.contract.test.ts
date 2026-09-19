/// <reference types="node" />
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  fixturePosts,
  fixtureReactionKinds,
  loadPostsService,
} from './posts-service-harness';

const webRoot = fileURLToPath(new URL('../../', import.meta.url));
const serverRoot = process.env.BOUTLET_SERVER_ROOT ?? path.resolve(webRoot, '../server');
assert.ok(
  existsSync(path.join(serverRoot, 'src/services/posts/posts-list.service.ts')),
  'Pagination contract tests require the Server checkout; set BOUTLET_SERVER_ROOT when it is not ../server.',
);

describe('WebApp initial page → Fastify continuation contract', () => {
  for (const scenario of [
    { name: 'anonymous', userId: undefined, excludeBlockedUsers: undefined },
    {
      name: 'authenticated with blocked authors',
      userId: 'viewer',
      excludeBlockedUsers: undefined,
    },
    {
      name: 'explicit blocked-author opt-out',
      userId: 'viewer',
      excludeBlockedUsers: false,
    },
    { name: 'private-channel membership', userId: 'member', excludeBlockedUsers: true },
  ]) {
    for (const theme of ['dark', 'light']) {
      it(`${scenario.name}, ${theme}: identical rows, cursors, selection and access predicates`, async (t) => {
        t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 8, 13) });
        const web = loadPostsService(webRoot, 'web');
        const server = loadPostsService(serverRoot, 'server');
        const args = {
          userId: scenario.userId,
          excludeBlockedUsers: scenario.excludeBlockedUsers,
          theme,
          orderBy: 'desc',
          limit: 20,
        };
        const webFirst = await web.search(args);
        const serverFirst = await server.search(args);
        assert.deepEqual(webFirst, serverFirst);
        assert.deepEqual(
          web.captured.filter((entry) => !entry.transactionId),
          server.captured.filter((entry) => !entry.transactionId),
          'SQL predicates, limit+1, selected fields and paywall access must match',
        );
        assert.equal(webFirst.items.length, 20);
        assert.ok(webFirst.cursor);

        const visited = [...webFirst.items];
        let webCursor = webFirst.cursor;
        let serverCursor = serverFirst.cursor;
        for (let page = 0; webCursor && page < 10; page++) {
          const fromWeb = await server.search({ ...args, cursor: webCursor });
          const fromServer = await server.search({ ...args, cursor: serverCursor });
          assert.deepEqual(fromWeb, fromServer);
          visited.push(...fromWeb.items);
          webCursor = fromWeb.cursor;
          serverCursor = fromServer.cursor;
        }
        assert.equal(webCursor, null, 'The last page must terminate pagination');
        const ids = visited.map((post) => post.id);
        assert.equal(
          new Set(ids).size,
          ids.length,
          'Tied publishedAt and createdAt must not repeat rows',
        );
        const expected = fixturePosts()
          .filter((post) => post.status === 'PUBLISHED' && post.type !== 'PORTFOLIO')
          .filter((post) => !post.channelId || scenario.userId === 'member')
          .filter(
            (post) =>
              !(
                scenario.userId === 'viewer' &&
                scenario.excludeBlockedUsers !== false &&
                post.authorId === 'blocked-author'
              ),
          )
          .sort(
            (a, b) =>
              +b.publishedAt - +a.publishedAt ||
              +a.createdAt - +b.createdAt ||
              a.id.localeCompare(b.id),
          )
          .map((post) => post.id);
        assert.deepEqual(
          ids,
          expected,
          'All eligible fixture rows must appear exactly once, in stable order',
        );
      });
    }
  }

  it('initial and subsequent pages expose view and read counts while keeping ranking data private', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 8, 13) });
    const web = loadPostsService(webRoot, 'web');
    const server = loadPostsService(serverRoot, 'server');
    const expectedCounts = new Map<string, { readCount: number; viewCount: number }>();
    for (const source of [web, server]) {
      for (const [index, post] of source.rows.entries()) {
        post.readCount = 2_400 + index;
        post.viewCount = 99_000 + index;
        post.hotScore = 12.5;
        expectedCounts.set(post.id, {
          readCount: post.readCount,
          viewCount: post.viewCount,
        });
      }
    }

    const args = { orderBy: 'desc', limit: 20 };
    const initial = await web.search(args);
    assert.ok(initial.cursor);
    const next = await server.search({ ...args, cursor: initial.cursor });
    assert.ok(next.items.length > 0);
    for (const post of [...initial.items, ...next.items]) {
      assert.equal(post.readCount, expectedCounts.get(post.id)?.readCount);
      assert.equal(post.viewCount, expectedCounts.get(post.id)?.viewCount);
      assert.ok(!('hotScore' in post), 'Ranking scores remain internal');
    }
  });

  for (const userId of [undefined, 'viewer', 'member']) {
    it(`reaction summaries use bounded snapshot queries and agree across pages (${userId ?? 'anonymous'})`, async (t) => {
      t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 8, 13) });
      const web = loadPostsService(webRoot, 'web');
      const server = loadPostsService(serverRoot, 'server');
      const args = { userId, orderBy: 'desc', limit: 20 };
      const first = await web.search(args);
      const serverFirst = await server.search(args);
      assert.deepEqual(first, serverFirst);
      assertPage(first.items, web, userId);
      assertPage(serverFirst.items, server, userId);
      assert.ok(first.cursor);
      const next = await server.search({ ...args, cursor: first.cursor });
      const webNext = await web.search({ ...args, cursor: first.cursor });
      assert.deepEqual(next, webNext);
      assertPage(next.items, server, userId);
      assertPage(webNext.items, web, userId);
      assert.equal(
        web.captured.filter((entry) => entry.model === '$transaction').length,
        2,
      );
      assert.equal(
        server.captured.filter((entry) => entry.model === '$transaction').length,
        2,
      );
    });
  }

  it('a deleted boundary row and a newly inserted head row do not disturb continuation', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 8, 13) });
    const web = loadPostsService(webRoot, 'web');
    const server = loadPostsService(serverRoot, 'server');
    const args = { userId: 'viewer', orderBy: 'desc', limit: 20 };
    const initial = await web.search(args);
    const baseline = await server.search({ ...args, cursor: initial.cursor });
    const lastId = initial.items.at(-1).id;
    server.rows.splice(
      server.rows.findIndex((post) => post.id === lastId),
      1,
    );
    const template = server.rows.find(
      (post) => post.authorId === 'author' && !post.channelId,
    )!;
    server.rows.push({
      ...template,
      id: 'new-head',
      publishedAt: new Date('2026-09-13T00:00:00Z'),
    });
    const next = await server.search({ ...args, cursor: initial.cursor });
    assert.deepEqual(next, baseline);
    assert.ok(!next.items.some((post: { id: string }) => post.id === 'new-head'));
  });
});

function assertPage(
  posts: Record<string, any>[],
  harness: ReturnType<typeof loadPostsService>,
  userId?: string,
) {
  const source = new Map(harness.rows.map((post) => [post.id, post]));
  let sawAllKinds = false;
  let sawEmpty = false;
  let sawMySelections = false;
  for (const post of posts) {
    const reactions = source.get(post.id)!.reactions as {
      kind: string;
      userId: string;
    }[];
    const byKind = Object.fromEntries(
      fixtureReactionKinds.flatMap((kind) => {
        const count = reactions.filter((reaction) => reaction.kind === kind).length;
        return count > 0 ? [[kind, count]] : [];
      }),
    );
    const myKinds = fixtureReactionKinds.filter((kind) =>
      reactions.some((reaction) => reaction.kind === kind && reaction.userId === userId),
    );
    assert.deepEqual(post.reactionSummary, { total: reactions.length, byKind, myKinds });
    assert.equal(
      post.reactionCount,
      reactions.length,
      'Aggregates replace stale scalar counters',
    );
    assert.deepEqual(post.reactions, [], 'The feed must not expose reactor identities');
    sawAllKinds ||= Object.keys(byKind).length === 16;
    sawEmpty ||= reactions.length === 0;
    sawMySelections ||= myKinds.length > 0;
  }
  assert.ok(sawAllKinds, 'The fixture page must exercise all 16 kinds');
  assert.ok(sawEmpty, 'The fixture page must exercise the empty summary');
  if (userId)
    assert.ok(sawMySelections, 'Authenticated fixtures must exercise own selections');

  const transaction = harness.captured
    .filter((entry) => entry.model === '$transaction')
    .at(-1)!;
  assert.deepEqual(transaction.query, { isolationLevel: 'RepeatableRead' });
  const queries = harness.captured.filter(
    (entry) =>
      entry.transactionId === transaction.transactionId && entry.model !== '$transaction',
  );
  assert.equal(
    queries.length,
    userId ? 2 : 1,
    'Exactly one aggregate and at most one viewer query per page',
  );
  const groups = queries.find((entry) => entry.model === 'postReaction.groupBy')!;
  const ids = posts.map((post) => post.id);
  assert.deepEqual(groups.query, {
    by: ['postId', 'kind'],
    where: { postId: { in: ids } },
    _count: { _all: true },
  });
  const own = queries.find((entry) => entry.model === 'postReaction.findMany');
  if (userId) {
    assert.ok(own);
    assert.deepEqual(own.query.where, { postId: { in: ids }, userId });
    assert.deepEqual(own.query.select, { postId: true, kind: true });
  } else assert.equal(own, undefined);
  const postQuery = harness.captured.filter((entry) => entry.model === 'post').at(-1)!;
  assert.ok(
    !postQuery.query.select?.reactions,
    'The main feed query must not load every reactor',
  );
}

describe('Windowed recommendations across WebApp and Server', () => {
  for (const [orderBy, windowDays] of [
    ['weekly-engagement-desc', 7],
    ['three-day-engagement-desc', 3],
  ] as const) {
    it(`${orderBy}: shares ranking, access filters and continuation cursors`, async (t) => {
      const anchor = Date.UTC(2026, 8, 19, 12);
      const dayMs = 24 * 60 * 60 * 1000;
      t.mock.timers.enable({ apis: ['Date'], now: anchor });
      const web = loadPostsService(webRoot, 'web');
      const server = loadPostsService(serverRoot, 'server');
      for (const service of [web, server]) {
        service.rows.forEach((row, index) => {
          row.publishedAt = new Date(anchor - Math.floor(index / 3) * dayMs);
          row.reactionCount = index % 4;
          row.readCount = index % 3;
          row.commentCount = index % 5;
          row.viewCount = 10000 - index;
        });
      }
      const args = { userId: 'viewer', orderBy, limit: 5 };
      const first = await web.search(args);
      assert.deepEqual(first, await server.search(args));
      assert.ok(first.cursor);
      assert.deepEqual(
        web.captured.filter((entry) => !entry.transactionId),
        server.captured.filter((entry) => !entry.transactionId),
      );
      const ids = first.items.map((row) => row.id);
      let cursor = first.cursor;
      t.mock.timers.setTime(anchor + 4 * dayMs);
      for (let page = 0; cursor && page < 20; page++) {
        const next = await server.search({ ...args, cursor });
        assert.deepEqual(next, await web.search({ ...args, cursor }));
        ids.push(...next.items.map((row) => row.id));
        cursor = next.cursor;
      }
      assert.equal(cursor, null);
      const bucket = (row) =>
        Math.floor((anchor - +row.publishedAt) / (windowDays * dayMs));
      const expected = web.rows
        .filter(
          (row) =>
            row.status === 'PUBLISHED' &&
            row.type !== 'PORTFOLIO' &&
            !row.channelId &&
            row.authorId !== 'blocked-author',
        )
        .sort(
          (a, b) =>
            bucket(a) - bucket(b) ||
            b.reactionCount - a.reactionCount ||
            b.readCount - a.readCount ||
            b.commentCount - a.commentCount ||
            +b.publishedAt - +a.publishedAt ||
            a.id.localeCompare(b.id),
        )
        .map((row) => row.id);
      assert.deepEqual(ids, expected);
      assert.equal(new Set(ids).size, ids.length);
    });
  }
});
