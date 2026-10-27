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
process.env.DISCOVERY_HOME_RECOMMENDED_V2 = 'false';
const legacySnapshotKey: typeof core.discoverySnapshotKey = (
  filters,
  visibility = 'public',
  legacy = false,
  mix = true,
) => core.discoverySnapshotKey(filters, visibility, legacy, mix, false);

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
  } = {},
) {
  const snapshots = new Map<string, DiscoverySnapshot>();
  const streams: Stream[] = [];
  const keys: string[] = [];
  let builds = 0;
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
    post: {
      findMany: async ({ where }: { where: unknown }) => {
        const promotion = JSON.stringify(where).includes('__recruitment');
        return idsIn(where)
          .filter((id) => !hidden.has(id) && (!promotion || !closed.has(id)))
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
    './discovery-home-ready': { isHomeDiscoverySchemaReady: async () => true },
    './discovery-home.store': {},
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
    get builds() {
      return builds;
    },
  };
}

function candidates({
  notices = true,
  recruitment = [55, 60, 65, 70, 75],
  count = 84,
} = {}): DiscoverySnapshotItem[] {
  const noticeSlots = new Set(notices ? [6, 18, 30] : []);
  return Array.from({ length: count }, (_, index) => {
    const ordinal = index + 1;
    const notice = noticeSlots.has(ordinal);
    const recruit = recruitment.includes(ordinal);
    return {
      ordinal,
      postId: notice
        ? `notice-${ordinal}`
        : recruit
          ? `recruitment-${ordinal}`
          : `post-${ordinal}`,
      authorId: notice ? 'official' : 'reader',
      announcementSlot: notice ? ordinal : null,
      recruitmentCandidate: recruit,
    };
  });
}

const home: DiscoveryPostsArgs = { surface: 'home', sort: 'recommended', type: 'all' };
const channel: DiscoveryPostsArgs = {
  surface: 'channel',
  channelId: 'channel-1',
  sort: 'recommended',
  type: 'all',
};
const scope = (args: DiscoveryPostsArgs) =>
  core.discoveryHash({
    filters: core.normalizedDiscoveryFilters(args),
    viewer: args.userId ?? null,
    memberships: [],
  });

async function drain(service: Service, args: DiscoveryPostsArgs, limits = [20]) {
  const ids: string[] = [];
  let cursor: string | null = null;
  let pageNumber = 0;
  do {
    assert(pageNumber < 200, 'pagination must terminate');
    const page = await service.searchDiscoveryPosts({
      ...args,
      cursor,
      limit: limits[pageNumber++ % limits.length],
    });
    ids.push(...page.items.map((item) => item.id));
    cursor = page.cursor;
    if (cursor)
      assert.equal(
        core.decodeDiscoveryCursor(cursor, scope(args)).recruitmentMix?.emitted,
        ids.length,
      );
  } while (cursor);
  return ids;
}

test('home service preserves official slots and returns every candidate once with 1, 7, 20 or changing page sizes', async () => {
  const rows = candidates();
  let expected: string[] | undefined;
  for (const limits of [[1], [7], [20], [1, 20, 7, 3]]) {
    const f = fixture(rows);
    const ids = await drain(f.service, home, limits);
    assert.equal(ids[5], 'notice-6');
    assert.equal(ids[17], 'notice-18');
    assert.equal(ids[29], 'notice-30');
    assert.equal(ids[7], 'recruitment-55');
    assert.equal(ids[15], 'recruitment-60');
    assert.equal(ids[25], 'recruitment-65');
    assert.equal(new Set(ids).size, rows.length);
    assert.deepEqual(new Set(ids), new Set(rows.map((row) => row.postId)));
    if (expected) assert.deepEqual(ids, expected);
    expected = ids;
    assert.equal(f.builds, 1);
    assert(
      ['ordinary', 'recruitment', 'announcements'].every((stream) =>
        f.streams.includes(stream as Stream),
      ),
    );
  }
});

test('channel service uses the same mix without official slots and suppresses extra promotion after a natural recruitment', async () => {
  const rows = candidates({ notices: false, recruitment: [3, 55, 65], count: 75 });
  const f = fixture(rows);
  const ids = await drain(f.service, channel, [7]);
  assert.equal(ids[2], 'recruitment-3');
  assert.equal(ids[7], 'post-8');
  assert.equal(ids[16], 'recruitment-55');
  assert.equal(ids[25], 'recruitment-65');
  assert.equal(new Set(ids).size, rows.length);
});

test('a recruitment that closes after snapshot creation keeps its natural place without omission', async () => {
  const rows = candidates({ notices: false, recruitment: [12, 55], count: 65 });
  const f = fixture(rows, { closed: new Set(['recruitment-12']) });
  const ids = await drain(f.service, channel, [7]);
  assert.equal(ids[7], 'post-8');
  assert.equal(ids[11], 'recruitment-12');
  assert.equal(ids[16], 'recruitment-55');
  assert.equal(new Set(ids).size, rows.length);
});

test('hidden candidates do not consume displayed slots, and every still-visible post survives pagination', async () => {
  const rows = candidates();
  const hidden = new Set(['post-1', 'post-2', 'recruitment-55']);
  const f = fixture(rows, { hidden });
  const ids = await drain(f.service, home, [1, 7, 20]);
  assert.equal(ids[5], 'notice-6');
  assert.equal(ids[7], 'recruitment-60');
  assert.equal(ids[17], 'notice-18');
  assert.equal(ids[29], 'notice-30');
  assert.deepEqual(
    new Set(ids),
    new Set(rows.filter((row) => !hidden.has(row.postId)).map((row) => row.postId)),
  );
  assert.equal(new Set(ids).size, ids.length);
});

test('hydration removals cannot mark an unseen recruitment as shown in the current window', async () => {
  const rows = candidates({ notices: false, recruitment: [3, 55, 65], count: 75 });
  const f = fixture(rows, { hydrationHidden: new Set(['recruitment-3']) });
  const ids = await drain(f.service, channel, [7]);
  assert(!ids.includes('recruitment-3'));
  assert.equal(ids[7], 'recruitment-55');
  assert.equal(ids[16], 'recruitment-65');
  assert.equal(new Set(ids).size, rows.length - 1);
});

test('legacy v2 home announcement cursors continue their original two streams', async () => {
  const rows = candidates({ recruitment: [] });
  const f = fixture(rows);
  const filters = core.normalizedDiscoveryFilters(home);
  const saved = f.store(
    legacySnapshotKey(filters, 'public', false, false),
    core.discoveryHash(filters),
  );
  const cursor = core.encodeDiscoveryCursor({
    v: 1,
    snapshot: saved.id,
    scope: scope(home),
    position: 5,
    expires: saved.expiresAt,
    announcements: { position: 6, emitted: 6 },
  });
  const page = await f.service.searchDiscoveryPosts({ ...home, cursor, limit: 7 });
  assert.deepEqual(
    page.items.map((item) => item.id),
    rows.slice(6, 13).map((row) => row.postId),
  );
  const decoded = core.decodeDiscoveryCursor(page.cursor!, scope(home));
  assert.equal(decoded.recruitmentMix, undefined);
  assert.equal(decoded.announcements?.emitted, 13);
  assert(f.streams.every((stream) => typeof stream === 'boolean'));
  assert.equal(f.builds, 0);
});

test('legacy v1 channel cursors keep their immutable ordinal order', async () => {
  const rows = candidates({ notices: false });
  const f = fixture(rows);
  const filters = core.normalizedDiscoveryFilters(channel);
  const saved = f.store(
    legacySnapshotKey(filters, 'public', true, false),
    core.discoveryHash(filters),
  );
  const cursor = core.encodeDiscoveryCursor({
    v: 1,
    snapshot: saved.id,
    scope: scope(channel),
    position: 7,
    expires: saved.expiresAt,
  });
  const page = await f.service.searchDiscoveryPosts({ ...channel, cursor, limit: 7 });
  assert.deepEqual(
    page.items.map((item) => item.id),
    rows.slice(7, 14).map((row) => row.postId),
  );
  assert.equal(
    core.decodeDiscoveryCursor(page.cursor!, scope(channel)).recruitmentMix,
    undefined,
  );
  assert(f.streams.every((stream) => stream === undefined));
  assert.equal(f.builds, 0);
});

test('missing or mutually incompatible mix state cannot silently replay an existing snapshot', async () => {
  const f = fixture(candidates());
  const first = await f.service.searchDiscoveryPosts({ ...home, limit: 7 });
  const missing = core.decodeDiscoveryCursor(first.cursor!, scope(home));
  delete missing.recruitmentMix;
  await assert.rejects(
    f.service.searchDiscoveryPosts({
      ...home,
      cursor: core.encodeDiscoveryCursor(missing),
    }),
    /DISCOVERY_CURSOR_EXPIRED/,
  );
  const conflicting = core.decodeDiscoveryCursor(first.cursor!, scope(home));
  conflicting.announcements = { position: 0, emitted: 0 };
  await assert.rejects(
    f.service.searchDiscoveryPosts({
      ...home,
      cursor: core.encodeDiscoveryCursor(conflicting),
    }),
    /INVALID_DISCOVERY_CURSOR/,
  );
});

test('a mix cursor is bound to the viewer, topic and channel while same-filter public heads share storage', async () => {
  const f = fixture(candidates({ notices: false }));
  const args: DiscoveryPostsArgs = {
    ...channel,
    userId: 'viewer-a',
    topic: 'crypto',
    limit: 7,
  };
  const first = await f.service.searchDiscoveryPosts(args);
  await f.service.searchDiscoveryPosts({ ...args, userId: 'viewer-b' });
  assert.equal(f.builds, 1);
  assert.equal(f.keys[0], f.keys[1]);
  for (const mismatch of [
    { userId: 'viewer-b' },
    { topic: 'ai' as const },
    { channelId: 'channel-2' },
  ]) {
    await assert.rejects(
      f.service.searchDiscoveryPosts({ ...args, ...mismatch, cursor: first.cursor }),
      /INVALID_DISCOVERY_CURSOR/,
    );
  }
});

test('new stream offsets cannot advance beyond the immutable snapshot', async () => {
  const f = fixture(candidates());
  const first = await f.service.searchDiscoveryPosts({ ...home, limit: 7 });
  for (const property of [
    'recruitmentPosition',
    'announcementPosition',
    'emitted',
  ] as const) {
    const decoded = core.decodeDiscoveryCursor(first.cursor!, scope(home));
    decoded.recruitmentMix![property] = 1000;
    await assert.rejects(
      f.service.searchDiscoveryPosts({
        ...home,
        cursor: core.encodeDiscoveryCursor(decoded),
      }),
      /DISCOVERY_CURSOR_EXPIRED/,
    );
  }
});

test('malformed recruitment cursor state is rejected before it can read another page', async () => {
  const f = fixture(candidates());
  const first = await f.service.searchDiscoveryPosts({ ...home, limit: 7 });
  const decoded = core.decodeDiscoveryCursor(first.cursor!, scope(home));
  const valid = decoded.recruitmentMix!;
  const malformed: unknown[] = [
    null,
    false,
    [],
    {},
    { ...valid, v: undefined },
    { ...valid, v: 2 },
    { ...valid, windowHasRecruitment: undefined },
    { ...valid, windowHasRecruitment: 'false' },
    { ...valid, emitted: 9, windowHasRecruitment: true },
  ];
  for (const property of [
    'recruitmentPosition',
    'announcementPosition',
    'emitted',
  ] as const) {
    for (const value of [undefined, -1, 0.5, Number.MAX_SAFE_INTEGER + 1, NaN, '7']) {
      malformed.push({ ...valid, [property]: value });
    }
  }
  const initialReads = f.streams.length;
  for (const recruitmentMix of malformed) {
    const cursor = Buffer.from(JSON.stringify({ ...decoded, recruitmentMix })).toString(
      'base64url',
    );
    await assert.rejects(
      f.service.searchDiscoveryPosts({ ...home, cursor }),
      /INVALID_DISCOVERY_CURSOR/,
    );
  }
  assert.equal(f.streams.length, initialReads);
});

test('latest, popular and explicit post type requests retain ordinary pagination', async () => {
  const rows = candidates({ notices: false });
  for (const args of [
    { ...channel, sort: 'latest' as const },
    { ...channel, sort: 'popular' as const },
    { ...channel, type: 'post' as const },
  ]) {
    const f = fixture(rows);
    const first = await f.service.searchDiscoveryPosts({ ...args, limit: 20 });
    assert.deepEqual(
      first.items.map((item) => item.id),
      rows.slice(0, 20).map((row) => row.postId),
    );
    assert.equal(
      core.decodeDiscoveryCursor(first.cursor!, scope(args)).recruitmentMix,
      undefined,
    );
    assert(f.streams.every((stream) => stream === undefined));
  }
});
