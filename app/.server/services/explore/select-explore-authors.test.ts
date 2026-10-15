import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Prisma } from '@prisma/client';

import { toHomePostsPage } from '~/lib/posts/home-posts.dto';

import { selectExploreAuthors } from './select-explore-authors';

type Dependencies = Parameters<typeof selectExploreAuthors>[1];
type RankingRow = Awaited<ReturnType<Dependencies['reader']['findMany']>>[number];
type Fixture = Record<string, any>;
const asOf = new Date('2026-09-20T12:00:00Z');
const day = 24 * 60 * 60 * 1000;
const scope = { viewerId: 'viewer', language: 'ko-KR' };

function post(id: string, authorId: string, daysAgo: number, reactions = 1): Fixture {
  return {
    id,
    authorId,
    boutRoot: null,
    mission: null,
    author: { id: authorId, isActive: true, deletedAt: null, blockedBy: [] },
    channelId: 'channel',
    channel: {
      slug: 'why-trending',
      status: 'ACTIVE',
      visibility: 'PUBLIC',
      deletedAt: null,
      linkOnly: false,
    },
    type: 'NOTE',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    deletedAt: null,
    publishedAt: new Date(asOf.getTime() - daysAgo * day),
    reactionCount: reactions,
    readCount: 0,
    commentCount: 0,
  };
}

// Evaluate actual Prisma predicates, including nested discovery/blocked-user policy.
function matches(row: Fixture | null, where: Fixture): boolean {
  if (!row) return false;
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'AND') return condition.every((entry: Fixture) => matches(row, entry));
    if (key === 'OR') return condition.some((entry: Fixture) => matches(row, entry));
    const value = row[key];
    if (condition instanceof Date) return Number(value) === condition.getTime();
    if (condition && typeof condition === 'object') {
      return Object.entries(condition).every(([operator, target]: [string, any]) => {
        if (operator === 'is')
          return target === null ? value == null : matches(value, target);
        if (operator === 'not') return value !== target;
        if (operator === 'in') return target.includes(value);
        if (operator === 'notIn') return !target.includes(value);
        if (operator === 'gt') return value > target;
        if (operator === 'gte') return value >= target;
        if (operator === 'lt') return value < target;
        if (operator === 'lte') return value <= target;
        if (operator === 'none')
          return !value.some((item: Fixture) => matches(item, target));
        return matches(value, { [operator]: target });
      });
    }
    return value === condition;
  });
}

function createDependencies(rows: Fixture[]) {
  const rankingQueries: Prisma.PostWhereInput[] = [];
  const hydratedIds: string[] = [];
  const deps: Dependencies = {
    reader: {
      async findMany({ where, orderBy, take, select }) {
        rankingQueries.push(where);
        return rows
          .filter((row) => matches(row, where))
          .sort((a, b) => {
            for (const field of orderBy) {
              const [key, order] = Object.entries(field)[0];
              const comparison = a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0;
              if (comparison) return order === 'desc' ? -comparison : comparison;
            }
            return 0;
          })
          .slice(0, take)
          .map(
            (row) =>
              Object.fromEntries(
                Object.keys(select).map((key) => [key, row[key]]),
              ) as RankingRow,
          );
      },
    },
    async findAuthor(where) {
      const candidate = rows.find((row) => matches(row, where));
      return candidate ? { authorId: candidate.authorId } : null;
    },
    async loadLatest(where) {
      const [latest] = rows
        .filter((row) => matches(row, where))
        .sort((a, b) => Number(b.publishedAt) - Number(a.publishedAt));
      if (!latest) return toHomePostsPage({ items: [] });
      hydratedIds.push(latest.id);
      return toHomePostsPage({
        items: [{ ...latest, document: { structure: 'masked-by-existing-hydration' } }],
        filesById: { [latest.id]: { url: `signed-${latest.id}` } },
        codeHtmlsByPostId: { [latest.id]: {} },
      });
    },
  };
  const run = () =>
    selectExploreAuthors({ scope, signal: new AbortController().signal, asOf }, deps);
  return { deps, run, rankingQueries, hydratedIds };
}

describe('Explore authors', () => {
  it('uses weekly ranking across all history and does not let one prolific author exhaust the candidates', async () => {
    const { run, hydratedIds, rankingQueries } = createDependencies([
      ...Array.from({ length: 50 }, (_, i) => post(`a-${i}`, 'a', 1 + i / 100, 100 - i)),
      post('b-best', 'b', 2, 1),
      post('c-old', 'c', 20, 5000),
      post('d-older', 'd', 700, 99999),
    ]);
    const page = await run();
    assert.deepEqual(
      page.items.map((item) => item.authorId),
      ['a', 'b', 'c'],
    );
    assert.deepEqual(hydratedIds, ['a-0', 'b-best', 'c-old']);
    assert.ok(
      rankingQueries.length < 12,
      'Skip repeated authors and empty weeks at the database',
    );
    assert.equal(page.nextCursor, null);
  });

  it('falls back to the next occupied week and keeps read count ahead of comments', async () => {
    const reads = { ...post('reads', 'reads-author', 10, 3), readCount: 5 };
    const comments = {
      ...post('comments', 'comments-author', 9, 3),
      readCount: 4,
      commentCount: 100,
    };
    const { run } = createDependencies([
      post('old-popular', 'old-author', 28, 9999),
      comments,
      reads,
    ]);
    assert.deepEqual(
      (await run()).items.map((item) => item.id),
      ['reads', 'comments', 'old-popular'],
    );
  });

  it('shows latest eligible posts rather than the selection posts, preserving hydrated resources and author rank', async () => {
    const latestA = { ...post('a-latest', 'a', 0, 0), channelId: null, channel: null };
    const latestB = post('b-latest', 'b', 0.1, 0);
    latestB.channel.slug = 'another-public-channel';
    const { run, hydratedIds } = createDependencies([
      post('a-best', 'a', 6, 20),
      post('b-best', 'b', 3, 10),
      latestA,
      latestB,
      { ...post('a-future', 'a', -1, 100) },
      { ...post('a-private', 'a', 0.01), visibility: 'PRIVATE' },
    ]);
    const page = await run();
    assert.deepEqual(
      page.items.map((item) => item.id),
      ['a-latest', 'b-latest'],
    );
    assert.deepEqual(hydratedIds, ['a-latest', 'b-latest']);
    assert.deepEqual(Object.keys(page.resources!.filesById!).sort(), [
      'a-latest',
      'b-latest',
    ]);
    assert.equal(page.items[0].document.structure, 'masked-by-existing-hydration');
  });

  it('excludes self, blocked/inactive authors, unpublished/private/deleted posts and undiscoverable channels', async () => {
    const invalid = [
      post('self', 'viewer', 0, 100),
      { ...post('private-post', 'private', 0, 100), visibility: 'PRIVATE' },
      { ...post('draft', 'draft', 0, 100), status: 'DRAFT' },
      { ...post('deleted-post', 'deleted', 0, 100), deletedAt: asOf },
      { ...post('portfolio', 'portfolio', 0, 100), type: 'PORTFOLIO' },
      { ...post('no-channel', 'none', 0, 100), channelId: null, channel: null },
      post('no-reactions', 'zero', 0, 0),
      post('blocked', 'blocked', 0, 100),
      post('inactive-author', 'inactive', 0, 100),
      post('deleted-author', 'deleted-author', 0, 100),
      post('private-channel', 'private-channel', 0, 100),
      post('inactive-channel', 'inactive-channel', 0, 100),
      post('deleted-channel', 'deleted-channel', 0, 100),
      post('link-only', 'link-only', 0, 100),
      post('non-curated', 'non-curated', 0, 100),
    ];
    invalid.find((row) => row.id === 'blocked')!.author.blockedBy = [
      { blockerId: 'viewer' },
    ];
    invalid.find((row) => row.id === 'inactive-author')!.author.isActive = false;
    invalid.find((row) => row.id === 'deleted-author')!.author.deletedAt = asOf;
    invalid.find((row) => row.id === 'private-channel')!.channel.visibility = 'PRIVATE';
    invalid.find((row) => row.id === 'inactive-channel')!.channel.status = 'INACTIVE';
    invalid.find((row) => row.id === 'deleted-channel')!.channel.deletedAt = asOf;
    invalid.find((row) => row.id === 'link-only')!.channel.linkOnly = true;
    invalid.find((row) => row.id === 'non-curated')!.channel.slug = 'other';
    const allowed = post('system-public', 'allowed', 60, 1);
    allowed.channel.visibility = 'SYSTEM';
    const { run } = createDependencies([...invalid, allowed]);
    assert.deepEqual(
      (await run()).items.map((item) => item.id),
      ['system-public'],
    );
  });

  it('never ranks hidden official speakers or uses their platform post as the latest author example', async () => {
    const hiddenBout = {
      ...post('official-bout', 'operator', 0, 100),
      boutRoot: { publicationOrigin: 'PLATFORM_PREPARED' },
    };
    const hiddenMission = {
      ...post('promoted-mission', 'promoter', 0, 99),
      mission: { publicationOrigin: 'COMMUNITY_PROMOTED' },
    };
    const unknown = {
      ...post('unknown-origin', 'unknown', 0, 98),
      boutRoot: { publicationOrigin: 'UNKNOWN' },
    };
    const personalPost = post('operator-personal-post', 'operator', 2, 2);
    const publicBout = {
      ...post('user-bout', 'participant', 1, 3),
      boutRoot: { publicationOrigin: 'USER_CREATED' },
    };
    const { run, hydratedIds } = createDependencies([
      hiddenBout,
      hiddenMission,
      unknown,
      personalPost,
      publicBout,
    ]);
    assert.deepEqual(
      (await run()).items.map((item) => item.id),
      ['user-bout', 'operator-personal-post'],
    );
    assert.deepEqual(hydratedIds, ['user-bout', 'operator-personal-post']);
  });

  it('skips candidates removed during selection and tolerates authors whose latest post disappears', async () => {
    const rows = [
      post('gone', 'gone', 1, 3),
      post('first', 'first', 2, 2),
      post('second', 'second', 3, 1),
    ];
    const { deps, run } = createDependencies(rows);
    const findAuthor = deps.findAuthor;
    deps.findAuthor = async (where) => {
      rows.splice(
        rows.findIndex((row) => row.id === 'gone'),
        rows.some((row) => row.id === 'gone') ? 1 : 0,
      );
      return findAuthor(where);
    };
    const loadLatest = deps.loadLatest;
    deps.loadLatest = async (where) => {
      const index = rows.findIndex((row) => row.id === 'first');
      if (index >= 0) rows.splice(index, 1);
      return loadLatest(where);
    };
    assert.deepEqual(
      (await run()).items.map((item) => item.id),
      ['second'],
    );
  });

  it('returns an empty bundle when no candidates qualify and stops on abort', async () => {
    const { run, deps, hydratedIds } = createDependencies([
      post('no-reactions', 'author', 1, 0),
    ]);
    const empty = await run();
    assert.deepEqual(empty.items, []);
    assert.deepEqual(empty.resources!.filesById, {});
    assert.deepEqual(hydratedIds, []);
    const controller = new AbortController();
    controller.abort(new Error('cancelled'));
    await assert.rejects(
      selectExploreAuthors({ scope, signal: controller.signal, asOf }, deps),
      /cancelled/,
    );
  });
});
