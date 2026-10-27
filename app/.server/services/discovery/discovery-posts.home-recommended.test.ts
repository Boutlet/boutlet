import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { Prisma } from '@prisma/client';
import ts from 'typescript';

import * as core from './discovery.core';
import type {
  DiscoveryPostsArgs,
  DiscoverySnapshot,
  DiscoverySnapshotItem,
} from './discovery.types';
import * as announcements from './discovery-announcements';
import * as homeRecommended from './discovery-home-recommended';
import * as recruitmentMix from './discovery-recruitment-mix';

// Explicitly exercise the pre-v4 reader and its still-valid in-flight cursors.
process.env.DISCOVERY_HOME_RECOMMENDED_V2 = 'true';

type Result = { items: Array<{ id: string }>; cursor: string | null };
type Service = { searchDiscoveryPosts(args: DiscoveryPostsArgs): Promise<Result> };
type Stream = boolean | recruitmentMix.RecruitmentMixStream | undefined;

/** Exercise the actual service orchestration without importing a live database. */
function fixture(
  rows: DiscoverySnapshotItem[],
  {
    hidden = new Set<string>(),
    closed = new Set<string>(),
    hydrationHidden = new Set<string>(),
    schemaReady = true,
    blockedAuthors = new Set<string>(),
  } = {},
) {
  const snapshots = new Map<string, DiscoverySnapshot>();
  const checkpoints = new Map<
    string,
    { snapshot: string; scope: string; state: homeRecommended.HomeRecommendedState }
  >();
  const streams: Stream[] = [];
  const keys: string[] = [];
  let builds = 0;
  let blockReads = 0;
  const idsIn = (where: unknown): string[] => {
    if (!where || typeof where !== 'object') return [];
    const record = where as Record<string, unknown>;
    const ids = record.id as { in?: string[] } | undefined;
    return ids?.in ?? Object.values(record).flatMap(idsIn);
  };
  const db = {
    $queryRaw: async (sql: Prisma.Sql) =>
      sql.text.includes('post_discovery_state') ? [{ ready: true }] : [{ exists: false }],
    channelMember: { findMany: async () => [] },
    userBlock: {
      findMany: async () => {
        blockReads++;
        return [...blockedAuthors].map((blockedUserId) => ({ blockedUserId }));
      },
    },
    post: {
      findMany: async ({ where }: { where: unknown }) => {
        const promotion = JSON.stringify(where).includes('__recruitment');
        return idsIn(where)
          .filter(
            (id) =>
              !hidden.has(id) &&
              !blockedAuthors.has(
                rows.find((row) => row.postId === id)?.authorId ?? '',
              ) &&
              (!promotion || !closed.has(id)),
          )
          .map((id) => ({ id }));
      },
    },
  };
  class HttpException extends Error {
    constructor(
      readonly status: number,
      message: string,
    ) {
      super(message);
    }
  }
  const mocks: Record<string, unknown> = {
    '@prisma/client': { Prisma },
    '~/db/prisma/prisma': { prisma: () => db },
    '~/.server/db/prisma/prisma': { prisma: db },
    '~/lib/exceptions': { HttpException, InvalidException: Error },
    '~/.server/lib/exceptions': { HttpException, InvalidException: Error },
    '../posts/utils/build-quote-post-policy': { buildQuotePostPolicy: () => ({}) },
    '../posts/utils/read-connected-post-target': {
      readConnectedPostTarget: async () => null,
    },
    './discovery.core': core,
    './discovery-home-recommended': homeRecommended,
    './discovery-home-ready': { isHomeDiscoverySchemaReady: async () => schemaReady },
    './discovery-home.store': {
      readHomeRecommendedCandidates: async (
        _id: string,
        state: homeRecommended.HomeRecommendedState,
        _database: unknown,
        blockedIds: string[] = [],
      ) => {
        const grouped = new Map<string, DiscoverySnapshotItem[]>();
        for (const row of rows) {
          if (row.authorId && blockedIds.includes(row.authorId)) continue;
          const key = JSON.stringify([row.homeLane, row.homeAuthorKey]);
          const after = state.consumed[key] ?? 0;
          if (row.homeAuthorRank! <= after || row.homeAuthorRank! > after + 6) continue;
          const lane = row.homeLane!;
          grouped.set(lane, [...(grouped.get(lane) ?? []), row]);
        }
        return [...grouped.values()].flatMap((items) =>
          items.sort((a, b) => a.homeLaneOrdinal! - b.homeLaneOrdinal!).slice(0, 100),
        );
      },
      readHomeRecommendedCheckpoint: async (
        snapshot: DiscoverySnapshot,
        scope: string,
        id: string,
      ) => {
        const saved = checkpoints.get(id);
        return saved?.snapshot === snapshot.id && saved.scope === scope
          ? structuredClone(saved.state)
          : null;
      },
      saveHomeRecommendedCheckpoint: async (
        snapshot: DiscoverySnapshot,
        scope: string,
        state: homeRecommended.HomeRecommendedState,
      ) => {
        const id = `87654321-1234-1234-1234-${String(checkpoints.size).padStart(12, '0')}`;
        checkpoints.set(id, {
          snapshot: snapshot.id,
          scope,
          state: structuredClone(state),
        });
        return id;
      },
    },
    './discovery-announcements': announcements,
    './discovery-recruitment-mix': recruitmentMix,
    './discovery-cache': {
      getDiscoverySnapshot: async (
        key: string,
        _freshness: number,
        build: () => Promise<DiscoverySnapshot>,
      ) => {
        keys.push(key);
        return [...snapshots.values()].find((row) => row.key === key) ?? build();
      },
      readDiscoverySnapshot: async (id: string) => snapshots.get(id) ?? null,
      readDiscoverySnapshotItems: async (
        _snapshot: DiscoverySnapshot,
        after: number,
        stream?: Stream,
      ) => {
        streams.push(stream);
        return rows
          .filter((row) => {
            if (row.ordinal <= after) return false;
            if (stream === undefined) return true;
            if (typeof stream === 'boolean')
              return (row.announcementSlot != null) === stream;
            if (stream === 'announcements') return row.announcementSlot != null;
            if (stream === 'recruitment')
              return row.announcementSlot == null && row.recruitmentCandidate === true;
            return row.announcementSlot == null && !row.recruitmentCandidate;
          })
          .slice(0, 100);
      },
    },
    './discovery-classification': {
      filterCurrentDiscoveryClassification: async (ids: string[]) => ids,
    },
    './discovery-hydrate': {
      hydrateDiscoveryRows: async (ids: string[]) => ({
        items: ids.filter((id) => !hydrationHidden.has(id)).map((id) => ({ id })),
      }),
    },
    './discovery-policy': {
      discoveryAccessWhere: async () => ({}),
      discoveryRecruitmentWhere: () => ({ __recruitment: true }),
    },
    './discovery-query': { buildDiscoveryCandidateSql: () => Prisma.sql`SELECT 1` },
    './discovery-snapshot.store': {
      materializeDiscoverySnapshot: async (key: string, filterHash: string) => {
        builds += 1;
        return store(key, filterHash);
      },
    },
  };
  function store(key: string, filterHash: string) {
    const snapshot: DiscoverySnapshot = {
      version: 1,
      id: `12345678-1234-1234-1234-${String(snapshots.size).padStart(12, '0')}`,
      key,
      filterHash,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60000,
      count: rows.length,
    };
    snapshots.set(snapshot.id, snapshot);
    return snapshot;
  }
  const module = { exports: {} };
  const code = ts.transpileModule(
    readFileSync(new URL('./discovery-posts.service.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  new Function('require', 'module', 'exports', code)(
    (name: string) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      throw new Error(`Unexpected live dependency: ${name}`);
    },
    module,
    module.exports,
  );
  return {
    service: module.exports as Service,
    store,
    streams,
    keys,
    checkpoints,
    get blockReads() {
      return blockReads;
    },
    get builds() {
      return builds;
    },
  };
}

function candidates(count = 100): DiscoverySnapshotItem[] {
  const rows = Array.from({ length: count }, (_, index) => {
    const ordinal = index + 1;
    const notice = [6, 18, 30].includes(ordinal);
    const recruit = [60, 70, 80].includes(ordinal);
    const signal = !notice && !recruit && index % 7 === 0;
    const fresh = !notice && !recruit && index % 5 === 0;
    return {
      ordinal,
      postId: `p-${ordinal}`,
      authorId: notice ? 'official' : `a-${index % 15}`,
      announcementSlot: notice ? ordinal : null,
      recruitmentCandidate: recruit,
      homeLane: notice
        ? 'announcements'
        : recruit
          ? 'recruitment'
          : signal
            ? fresh
              ? 'fresh-signal'
              : 'signal'
            : fresh
              ? 'fresh-post'
              : 'ranked',
      homeRole: recruit
        ? ordinal === 70
          ? 'MISSION'
          : 'BOUT'
        : signal
          ? 'SIGNAL'
          : 'POST',
      homeAuthorKey: notice ? 'user:official' : `user:a-${index % 15}`,
    } as DiscoverySnapshotItem;
  });
  const groups = new Map<string, DiscoverySnapshotItem[]>();
  for (const row of rows) {
    const key = JSON.stringify([row.homeLane, row.homeAuthorKey]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
    row.homeLaneOrdinal = row.ordinal;
  }
  for (const group of groups.values())
    group.forEach((row, index) => {
      row.homeAuthorRank = index + 1;
      row.homeAuthorCount = group.length;
    });
  return rows;
}
const home: DiscoveryPostsArgs = { surface: 'home', sort: 'recommended', type: 'all' };
const scope = (args: DiscoveryPostsArgs) =>
  core.discoveryHash({
    filters: core.normalizedDiscoveryFilters(args),
    viewer: args.userId ?? null,
    memberships: [],
  });
async function drain(f: ReturnType<typeof fixture>, args = home, limits = [20]) {
  const ids: string[] = [];
  let cursor: string | null = null;
  let n = 0;
  do {
    assert(n < 500);
    const page = await f.service.searchDiscoveryPosts({
      ...args,
      cursor,
      limit: limits[n++ % limits.length],
    });
    ids.push(...page.items.map((item) => item.id));
    cursor = page.cursor;
    if (cursor) {
      const decoded = core.decodeDiscoveryCursor(cursor, scope(args));
      assert(decoded.homeRecommended);
      assert.equal(decoded.position, ids.length);
      assert(cursor.length < 1500);
    }
  } while (cursor);
  return ids;
}

test('v4 home composition survives cross-page state and variable page limits without missing IDs', async () => {
  const rows = candidates();
  let expected: string[] | undefined;
  for (const limits of [[1], [6], [20], [1, 6, 20, 3]]) {
    const ids = await drain(fixture(rows), home, limits);
    assert.equal(new Set(ids).size, rows.length);
    assert.deepEqual(new Set(ids), new Set(rows.map((r) => r.postId)));
    assert.equal(ids[5], 'p-6');
    assert.equal(ids[17], 'p-18');
    assert.equal(ids[29], 'p-30');
    assert(
      ids
        .slice(0, 6)
        .some((id) => rows.find((r) => r.postId === id)!.recruitmentCandidate),
    );
    if (expected) assert.deepEqual(ids, expected);
    expected = ids;
  }
});

test('a home checkpoint is bound to its snapshot, viewer, filter and cannot be omitted', async () => {
  const f = fixture(candidates());
  const first = await f.service.searchDiscoveryPosts({ ...home, userId: 'a', limit: 6 });
  for (const patch of [
    { userId: 'b' },
    { topic: 'ai' as const },
    { type: 'signal' as const },
  ])
    await assert.rejects(
      f.service.searchDiscoveryPosts({
        ...home,
        userId: 'a',
        ...patch,
        cursor: first.cursor,
      }),
      /INVALID_DISCOVERY_CURSOR/,
    );
  const decoded = core.decodeDiscoveryCursor(
    first.cursor!,
    scope({ ...home, userId: 'a' }),
  );
  await assert.rejects(
    f.service.searchDiscoveryPosts({
      ...home,
      userId: 'a',
      cursor: core.encodeDiscoveryCursor({ ...decoded, homeRecommended: undefined }),
    }),
    /DISCOVERY_CURSOR_EXPIRED/,
  );
  await assert.rejects(
    f.service.searchDiscoveryPosts({
      ...home,
      userId: 'a',
      cursor: core.encodeDiscoveryCursor({
        ...decoded,
        homeRecommended: { v: 1, checkpoint: '00000000-0000-0000-0000-000000000000' },
      }),
    }),
    /DISCOVERY_CURSOR_EXPIRED/,
  );
});

test('repeated requests with one cursor replay the same remaining order', async () => {
  const f = fixture(candidates());
  const first = await f.service.searchDiscoveryPosts({ ...home, limit: 6 });
  const a = await f.service.searchDiscoveryPosts({
    ...home,
    cursor: first.cursor,
    limit: 20,
  });
  const b = await f.service.searchDiscoveryPosts({
    ...home,
    cursor: first.cursor,
    limit: 20,
  });
  assert.deepEqual(a.items, b.items);
  assert(!a.items.some((item) => first.items.some((old) => old.id === item.id)));
});

test('hidden and final-hydration removals do not consume displayed composition slots', async () => {
  const rows = candidates();
  const hidden = new Set(['p-1', 'p-60']);
  const hydrationHidden = new Set(['p-2', 'p-70']);
  const ids = await drain(fixture(rows, { hidden, hydrationHidden }), home, [1, 6, 20]);
  assert.equal(ids[5], 'p-6');
  assert.equal(ids[17], 'p-18');
  assert(ids.slice(0, 6).includes('p-80'));
  assert.deepEqual(
    new Set(ids),
    new Set(
      rows
        .filter((row) => !hidden.has(row.postId) && !hydrationHidden.has(row.postId))
        .map((r) => r.postId),
    ),
  );
});

test('explicit home post/signal/recruitment filters keep their candidate types across cursors', async () => {
  const rows = candidates();
  for (const [type, roles] of [
    ['post', ['POST']],
    ['signal', ['SIGNAL']],
    ['recruitment', ['BOUT', 'MISSION']],
  ] as const) {
    const filtered = rows.filter((row) =>
      (roles as readonly string[]).includes(row.homeRole!),
    );
    const ids = await drain(fixture(filtered), { ...home, type }, [1, 6, 20]);
    assert.deepEqual(new Set(ids), new Set(filtered.map((r) => r.postId)));
  }
});

test('missing additive schema serves the existing indexed home feed without writing checkpoints', async () => {
  const f = fixture(candidates(), { schemaReady: false });
  const first = await f.service.searchDiscoveryPosts({ ...home, limit: 6 });
  const decoded = core.decodeDiscoveryCursor(first.cursor!, scope(home));
  assert.equal(decoded.homeRecommended, undefined);
  assert(decoded.recruitmentMix);
  assert.equal(f.checkpoints.size, 0);
  assert(f.streams.includes('ordinary'));
  const second = await f.service.searchDiscoveryPosts({
    ...home,
    cursor: first.cursor,
    limit: 6,
  });
  assert(!second.items.some((item) => first.items.some((old) => old.id === item.id)));
});

test('disabling new home heads never invalidates an already-issued v4 cursor', async () => {
  const f = fixture(candidates());
  const first = await f.service.searchDiscoveryPosts({ ...home, limit: 6 });
  process.env.DISCOVERY_HOME_RECOMMENDED_V2 = 'false';
  try {
    const next = await f.service.searchDiscoveryPosts({
      ...home,
      cursor: first.cursor,
      limit: 20,
    });
    assert(core.decodeDiscoveryCursor(next.cursor!, scope(home)).homeRecommended);
    assert.equal(next.items.length, 20);
    assert(!next.items.some((item) => first.items.some((old) => old.id === item.id)));
  } finally {
    process.env.DISCOVERY_HOME_RECOMMENDED_V2 = 'true';
  }
});

test('logged-in home filters blocked authors before candidate reads and rechecks buffered blocks', async () => {
  const rows = candidates();
  const blockedAuthors = new Set(['a-1']);
  const f = fixture(rows, { blockedAuthors });
  const args = { ...home, userId: 'viewer' };
  const first = await f.service.searchDiscoveryPosts({ ...args, limit: 6 });
  assert(
    first.items.every(
      (item) => rows.find((row) => row.postId === item.id)!.authorId !== 'a-1',
    ),
  );
  blockedAuthors.add('a-3');
  const second = await f.service.searchDiscoveryPosts({
    ...args,
    cursor: first.cursor,
    limit: 20,
  });
  assert(
    second.items.every(
      (item) =>
        !blockedAuthors.has(rows.find((row) => row.postId === item.id)!.authorId!),
    ),
  );
  assert.equal(f.blockReads, 2, 'one batched block lookup per page');
  assert(!second.items.some((item) => first.items.some((old) => old.id === item.id)));
});
