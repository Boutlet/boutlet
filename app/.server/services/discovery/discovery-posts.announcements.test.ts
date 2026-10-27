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

/** Load the real service with isolated storage/access doubles; never open a database. */
function fixture(rows: DiscoverySnapshotItem[], hidden = new Set<string>()) {
  const snapshots = new Map<string, DiscoverySnapshot>();
  const streams: Array<boolean | undefined> = [];
  const keys: string[] = [];
  let builds = 0;
  const db = {
    $queryRaw: async (sql: Prisma.Sql) =>
      sql.text.includes('post_discovery_state') ? [{ ready: true }] : [{ exists: false }],
    channelMember: { findMany: async () => [] },
    post: {
      findMany: async ({
        where,
      }: {
        where: { AND: [unknown, { id: { in: string[] } }] };
      }) => where.AND[1].id.in.filter((id) => !hidden.has(id)).map((id) => ({ id })),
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
        notices?: boolean,
      ) => {
        streams.push(notices);
        return rows
          .filter(
            (row) =>
              row.ordinal > after &&
              (notices === undefined || (row.announcementSlot != null) === notices),
          )
          .slice(0, 100);
      },
    },
    './discovery-classification': {
      filterCurrentDiscoveryClassification: async (ids: string[]) => ids,
    },
    './discovery-hydrate': {
      hydrateDiscoveryRows: async (ids: string[]) => ({
        items: ids.map((id) => ({ id })),
      }),
    },
    './discovery-policy': { discoveryAccessWhere: async () => ({}) },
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
      id: '12345678-1234-1234-1234-123456789abc',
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
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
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

function rowsWithNotices(): DiscoverySnapshotItem[] {
  const notices = new Set([6, 18, 30]);
  return Array.from({ length: 43 }, (_, index) => {
    const ordinal = index + 1;
    return {
      ordinal,
      postId: notices.has(ordinal) ? `notice-${ordinal}` : `post-${ordinal}`,
      authorId: notices.has(ordinal) ? 'official' : 'reader',
      announcementSlot: notices.has(ordinal) ? ordinal : null,
    };
  });
}

// Explicit story filters retain the existing two-stream announcement reader.
const home: DiscoveryPostsArgs = {
  surface: 'home',
  sort: 'recommended',
  type: 'stories',
  limit: 5,
};
const scope = (args: DiscoveryPostsArgs) =>
  core.discoveryHash({
    filters: core.normalizedDiscoveryFilters(args),
    viewer: args.userId ?? null,
    memberships: [],
  });

test('service pages keep notices at displayed slots without skips or repeats after hidden rows', async () => {
  const rows = rowsWithNotices();
  const hidden = new Set(['post-1', 'post-2', 'post-3']);
  const f = fixture(rows, hidden);
  let cursor: string | null = null;
  const ids: string[] = [];
  do {
    const page = await f.service.searchDiscoveryPosts({ ...home, cursor });
    ids.push(...page.items.map((item) => item.id));
    cursor = page.cursor;
    if (cursor) {
      const decoded = core.decodeDiscoveryCursor(cursor, scope(home));
      assert.equal(decoded.announcements?.emitted, ids.length);
    }
  } while (cursor && ids.length < 100);
  assert.equal(cursor, null);
  assert.equal(ids[5], 'notice-6');
  assert.equal(ids[17], 'notice-18');
  assert.equal(ids[29], 'notice-30');
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(
    new Set(ids),
    new Set(rows.filter((row) => !hidden.has(row.postId)).map((row) => row.postId)),
  );
  assert.equal(f.builds, 1);
  assert.equal(f.keys[0], legacySnapshotKey(core.normalizedDiscoveryFilters(home)));
  assert(f.streams.includes(true) && f.streams.includes(false));
});

test('legacy cursor continues its immutable old home snapshot without entering notice streams', async () => {
  const rows = rowsWithNotices().map((row) => ({ ...row, announcementSlot: null }));
  const f = fixture(rows);
  const filters = core.normalizedDiscoveryFilters(home);
  const saved = f.store(
    legacySnapshotKey(filters, 'public', true),
    core.discoveryHash(filters),
  );
  const cursor = core.encodeDiscoveryCursor({
    v: 1,
    snapshot: saved.id,
    scope: scope(home),
    position: 4,
    expires: saved.expiresAt,
  });
  const page = await f.service.searchDiscoveryPosts({ ...home, cursor });
  assert.deepEqual(
    page.items.map((item) => item.id),
    rows.slice(4, 9).map((row) => row.postId),
  );
  assert.equal(
    core.decodeDiscoveryCursor(page.cursor!, scope(home)).announcements,
    undefined,
  );
  assert(f.streams.every((stream) => stream === undefined));
  assert.equal(f.builds, 0);
});

test('a new snapshot rejects a cursor with missing notice offsets instead of replaying rows', async () => {
  const f = fixture(rowsWithNotices());
  const first = await f.service.searchDiscoveryPosts(home);
  const decoded = core.decodeDiscoveryCursor(first.cursor!, scope(home));
  delete decoded.announcements;
  await assert.rejects(
    f.service.searchDiscoveryPosts({
      ...home,
      cursor: core.encodeDiscoveryCursor(decoded),
    }),
    /DISCOVERY_CURSOR_EXPIRED/,
  );
});

test('new cursor is viewer-bound while public snapshots remain shared', async () => {
  const f = fixture(rowsWithNotices());
  const a = { ...home, userId: 'reader-a' };
  const b = { ...home, userId: 'reader-b' };
  const first = await f.service.searchDiscoveryPosts(a);
  await f.service.searchDiscoveryPosts(b);
  assert.equal(f.builds, 1);
  assert.equal(f.keys[0], f.keys[1]);
  await assert.rejects(
    f.service.searchDiscoveryPosts({ ...b, cursor: first.cursor }),
    /INVALID_DISCOVERY_CURSOR/,
  );
});

test('a cursor cannot move either stream beyond the immutable snapshot', async () => {
  const f = fixture(rowsWithNotices());
  const first = await f.service.searchDiscoveryPosts(home);
  const decoded = core.decodeDiscoveryCursor(first.cursor!, scope(home));
  decoded.announcements!.position = 1000;
  await assert.rejects(
    f.service.searchDiscoveryPosts({
      ...home,
      cursor: core.encodeDiscoveryCursor(decoded),
    }),
    /DISCOVERY_CURSOR_EXPIRED/,
  );
});
