/// <reference types="node" />
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { fixturePosts, loadPostsService } from './posts-service-harness';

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
          web.captured,
          server.captured,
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

  it('initial and subsequent pages expose readership counts without impression or ranking data', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 8, 13) });
    const web = loadPostsService(webRoot, 'web');
    const server = loadPostsService(serverRoot, 'server');
    const expectedCounts = new Map<string, number>();
    for (const source of [web, server]) {
      for (const [index, post] of source.rows.entries()) {
        post.readCount = 2_400 + index;
        post.viewCount = 99_000 + index;
        post.hotScore = 12.5;
        expectedCounts.set(post.id, post.readCount);
      }
    }

    const args = { orderBy: 'desc', limit: 20 };
    const initial = await web.search(args);
    assert.ok(initial.cursor);
    const next = await server.search({ ...args, cursor: initial.cursor });
    assert.ok(next.items.length > 0);
    for (const post of [...initial.items, ...next.items]) {
      assert.equal(post.readCount, expectedCounts.get(post.id));
      assert.ok(!('viewCount' in post), 'Impression counts remain internal');
      assert.ok(!('hotScore' in post), 'Ranking scores remain internal');
    }
  });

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
