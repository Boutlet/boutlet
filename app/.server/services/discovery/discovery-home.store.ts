import { createHash } from 'node:crypto';

import { Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

import { DiscoveryBusyError } from './discovery.core';
import type { DiscoverySnapshot } from './discovery.types';
import type {
  HomeLane,
  HomeRecommendedState,
  HomeRow,
} from './discovery-home-recommended';

type HomeDatabase = Pick<typeof prisma, '$queryRaw' | '$transaction'>;
type HomeReader = Pick<typeof prisma, '$queryRaw'>;
const HOME_LANES: HomeLane[] = [
  'ranked',
  'fresh-post',
  'signal',
  'fresh-signal',
  'recruitment',
  'announcements',
];
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const SCOPE = /^[a-f0-9]{64}$/;

// Checkpoints retain deferred author positions, never post text or viewer DTOs.
// These admission limits bound a single 30-minute scroll without silently
// dropping deferred posts. Exact retry states reuse their original checkpoint.
export const HOME_DISCOVERY_MAX_STATE_BYTES = 1024 * 1024;
export const HOME_DISCOVERY_MAX_AUTHORS = 8192;
export const HOME_DISCOVERY_MAX_CHECKPOINTS = 2048;
const MAX_BUFFER_ROWS = 600;

function validAuthor(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 80;
}
function counter(value: unknown, maximum: number): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0 && Number(value) <= maximum;
}

/** Validate persisted JSON before using its keys as bounded SQL continuation data. */
function stateData(value: unknown, count = 2147483647) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const state = value as HomeRecommendedState;
  if (
    state.v !== 1 ||
    !counter(state.emitted, count) ||
    !counter(state.lastFresh, state.emitted) ||
    !counter(state.lastSignal, state.emitted) ||
    typeof state.windowHasRecruitment !== 'boolean' ||
    !Array.isArray(state.recentAuthors) ||
    state.recentAuthors.length > 5 ||
    !state.recentAuthors.every(validAuthor) ||
    !state.consumed ||
    typeof state.consumed !== 'object' ||
    Array.isArray(state.consumed)
  )
    return null;
  const entries = Object.entries(state.consumed);
  if (entries.length > HOME_DISCOVERY_MAX_AUTHORS) return null;
  const touched: Array<{ lane: HomeLane; authorKey: string; consumed: number }> = [];
  for (const [key, consumed] of entries) {
    if (!counter(consumed, count)) return null;
    let pair: unknown;
    try {
      pair = JSON.parse(key);
    } catch {
      return null;
    }
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      !HOME_LANES.includes(pair[0]) ||
      !validAuthor(pair[1]) ||
      JSON.stringify(pair) !== key
    )
      return null;
    touched.push({ lane: pair[0], authorKey: pair[1], consumed });
  }
  if (
    state.buffer !== undefined &&
    (!Array.isArray(state.buffer) || state.buffer.length > MAX_BUFFER_ROWS)
  )
    return null;
  const buffer: HomeRow[] = [];
  const bufferedIds = new Set<string>();
  const bufferedOrdinals = new Set<number>();
  for (const row of state.buffer ?? []) {
    if (
      !row ||
      typeof row !== 'object' ||
      typeof row.postId !== 'string' ||
      !row.postId.length ||
      row.postId.length > 32 ||
      bufferedIds.has(row.postId) ||
      !(
        row.authorId === null ||
        (typeof row.authorId === 'string' &&
          row.authorId.length > 0 &&
          row.authorId.length <= 32)
      ) ||
      !HOME_LANES.includes(row.homeLane) ||
      !validAuthor(row.homeAuthorKey) ||
      !counter(row.ordinal, count) ||
      row.ordinal === 0 ||
      bufferedOrdinals.has(row.ordinal) ||
      !counter(row.homeLaneOrdinal, count) ||
      row.homeLaneOrdinal === 0 ||
      !counter(row.homeAuthorCount, count) ||
      row.homeAuthorCount === 0 ||
      !counter(row.homeAuthorRank, row.homeAuthorCount) ||
      row.homeAuthorRank === 0 ||
      !['POST', 'BOUT', 'MISSION', 'SIGNAL'].includes(row.homeRole) ||
      !(
        row.announcementSlot == null ||
        (counter(row.announcementSlot, 2147483647) && row.announcementSlot > 0)
      ) ||
      !(row.recruitmentCandidate == null || typeof row.recruitmentCandidate === 'boolean')
    )
      return null;
    bufferedIds.add(row.postId);
    bufferedOrdinals.add(row.ordinal);
    // Copy the public rank contract only, even if a caller accidentally passes
    // a hydrated row containing a body, signed media URL, or viewer fields.
    buffer.push({
      ordinal: row.ordinal,
      postId: row.postId,
      authorId: row.authorId,
      announcementSlot: row.announcementSlot ?? null,
      recruitmentCandidate: row.recruitmentCandidate ?? null,
      homeLane: row.homeLane,
      homeAuthorKey: row.homeAuthorKey,
      homeAuthorRank: row.homeAuthorRank,
      homeAuthorCount: row.homeAuthorCount,
      homeLaneOrdinal: row.homeLaneOrdinal,
      homeRole: row.homeRole,
    });
  }
  // Canonical key order makes retries with equivalent maps share one opaque ID.
  entries.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  const normalized: HomeRecommendedState = {
    v: 1,
    emitted: state.emitted,
    recentAuthors: [...state.recentAuthors],
    lastFresh: state.lastFresh,
    lastSignal: state.lastSignal,
    windowHasRecruitment: state.windowHasRecruitment,
    consumed: Object.fromEntries(entries),
    ...(buffer.length ? { buffer } : {}),
  };
  if (
    Buffer.byteLength(JSON.stringify(normalized), 'utf8') > HOME_DISCOVERY_MAX_STATE_BYTES
  )
    return null;
  // Candidate metadata is immutable and already stored once per snapshot.
  // Persist only its ordinals instead of copying up to 600 rows on every page.
  const serialized = compactState(
    normalized,
    buffer.map((row) => row.ordinal),
  );
  return { state: normalized, serialized, touched };
}

function compactState(state: HomeRecommendedState, ordinals: number[]) {
  const { buffer: _buffer, ...metadata } = state;
  return JSON.stringify({
    ...metadata,
    ...(ordinals.length ? { bufferOrdinals: ordinals } : {}),
  });
}

function persistedStateData(value: unknown, count: number) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.hasOwn(value, 'buffer')
  )
    return null;
  const raw = value as Record<string, unknown>;
  const ordinals = raw.bufferOrdinals === undefined ? [] : raw.bufferOrdinals;
  if (
    !Array.isArray(ordinals) ||
    ordinals.length > MAX_BUFFER_ROWS ||
    !ordinals.every((ordinal) => counter(ordinal, count) && ordinal > 0) ||
    new Set(ordinals).size !== ordinals.length
  )
    return null;
  const data = stateData(raw, count);
  if (!data) return null;
  const serialized = compactState(data.state, ordinals);
  if (Buffer.byteLength(serialized, 'utf8') > HOME_DISCOVERY_MAX_STATE_BYTES) return null;
  return {
    state: data.state,
    ordinals: ordinals as number[],
    serialized,
  };
}

function checkpointId(snapshotId: string, scope: string, serialized: string): string {
  const digest = createHash('sha256')
    .update(JSON.stringify([snapshotId, scope, serialized]))
    .digest('hex')
    .slice(0, 32)
    .split('');
  digest[12] = '5';
  digest[16] = ((parseInt(digest[16], 16) & 3) | 8).toString(16);
  const hex = digest.join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function readHomeRecommendedCheckpoint(
  snapshot: DiscoverySnapshot,
  scope: string,
  id: string,
  database: HomeReader = prisma,
): Promise<HomeRecommendedState | null> {
  if (!UUID.test(id) || !UUID.test(snapshot.id) || !SCOPE.test(scope)) return null;
  const rows = await database.$queryRaw<Array<{ state: unknown }>>(Prisma.sql`
    SELECT checkpoint.state FROM home_discovery_checkpoints checkpoint
    JOIN post_discovery_snapshots snapshot ON snapshot.id = checkpoint."snapshotId"
    WHERE checkpoint.id = ${id} AND checkpoint."snapshotId" = ${snapshot.id}
      AND checkpoint.scope = ${scope} AND checkpoint."expiresAt" > NOW()
      AND snapshot."expiresAt" > NOW()
  `);
  const data = rows[0] ? persistedStateData(rows[0].state, snapshot.count) : null;
  if (!data) return null;
  if (!data.ordinals.length) return data.state;
  // One indexed batch restores the metadata pool in its original order. This
  // never reads source posts, text, media addresses or cached authorization.
  const buffer = await database.$queryRaw<HomeRow[]>(Prisma.sql`
    SELECT ordinal,"postId","authorId","announcementSlot","recruitmentCandidate",
      "homeLane","homeAuthorKey","homeAuthorRank","homeAuthorCount","homeLaneOrdinal","homeRole"
    FROM post_discovery_snapshot_items WHERE "snapshotId" = ${snapshot.id}
      AND ordinal = ANY(${data.ordinals}::integer[]) AND "homeLane" IS NOT NULL
  `);
  if (buffer.length !== data.ordinals.length) return null;
  const byOrdinal = new Map(buffer.map((row) => [row.ordinal, row]));
  return (
    stateData(
      { ...data.state, buffer: data.ordinals.map((ordinal) => byOrdinal.get(ordinal)) },
      snapshot.count,
    )?.state ?? null
  );
}

export async function saveHomeRecommendedCheckpoint(
  snapshot: DiscoverySnapshot,
  scope: string,
  state: HomeRecommendedState,
  database: HomeDatabase = prisma,
): Promise<string> {
  const data = stateData(state, snapshot.count);
  if (!data || !UUID.test(snapshot.id) || !SCOPE.test(scope))
    throw new DiscoveryBusyError();
  const id = checkpointId(snapshot.id, scope, data.serialized);
  return database.$transaction(async (tx) => {
    // Serialize only checkpoint admission for this viewer/filter scope. Other
    // viewers and shared snapshot generation never wait on this lock.
    await tx.$queryRaw(Prisma.sql`
      SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${`home-checkpoint:${snapshot.id}:${scope}`}, 0))
    `);
    const existing = await tx.$queryRaw<Array<{ state: unknown }>>(Prisma.sql`
      SELECT state FROM home_discovery_checkpoints WHERE id = ${id}
        AND "snapshotId" = ${snapshot.id} AND scope = ${scope} AND "expiresAt" > NOW()
    `);
    if (existing[0]) {
      if (
        persistedStateData(existing[0].state, snapshot.count)?.serialized !==
        data.serialized
      )
        throw new DiscoveryBusyError();
      return id;
    }
    const counts = await tx.$queryRaw<Array<{ count: number }>>(Prisma.sql`
      SELECT COUNT(*)::integer AS count FROM home_discovery_checkpoints
      WHERE "snapshotId" = ${snapshot.id} AND scope = ${scope} AND "expiresAt" > NOW()
    `);
    if ((counts[0]?.count ?? 0) >= HOME_DISCOVERY_MAX_CHECKPOINTS)
      throw new DiscoveryBusyError();
    const saved = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      INSERT INTO home_discovery_checkpoints (id,"snapshotId",scope,state,"expiresAt")
      SELECT ${id}, snapshot.id, ${scope}, ${data.serialized}::jsonb, snapshot."expiresAt"
      FROM post_discovery_snapshots snapshot WHERE snapshot.id = ${snapshot.id} AND snapshot."expiresAt" > NOW()
      ON CONFLICT (id) DO NOTHING RETURNING id
    `);
    if (!saved[0]) throw new DiscoveryBusyError();
    return id;
  });
}

/** Read bounded author heads from immutable rank metadata, never source content. */
export async function readHomeRecommendedCandidates(
  snapshotId: string,
  state: HomeRecommendedState,
  database: HomeReader = prisma,
  blockedAuthorIds: string[] = [],
): Promise<HomeRow[]> {
  const data = stateData(state);
  if (
    !data ||
    !UUID.test(snapshotId) ||
    !Array.isArray(blockedAuthorIds) ||
    !blockedAuthorIds.every(
      (id) => typeof id === 'string' && id.length > 0 && id.length <= 32,
    )
  )
    throw new DiscoveryBusyError();
  const blocked = [...new Set(blockedAuthorIds)];
  return database.$queryRaw<HomeRow[]>(Prisma.sql`
    WITH touched AS MATERIALIZED (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(data.touched)}::jsonb)
        AS entry(lane text,"authorKey" text,consumed integer)
    ), seed_groups AS (
      SELECT lane, author_rank FROM unnest(${HOME_LANES}::text[]) AS lanes(lane)
      CROSS JOIN generate_series(1,6) AS ranks(author_rank)
    ), untouched AS (
      SELECT heads.* FROM seed_groups seed
      CROSS JOIN LATERAL (
        SELECT item.* FROM post_discovery_snapshot_items item
        WHERE item."snapshotId" = ${snapshotId} AND item."homeLane" = seed.lane
          AND item."homeAuthorRank" = seed.author_rank
          AND (item."authorId" IS NULL OR NOT (item."authorId" = ANY(${blocked}::text[])))
          AND NOT EXISTS (SELECT 1 FROM touched t WHERE t.lane = item."homeLane" AND t."authorKey" = item."homeAuthorKey")
        ORDER BY item."homeLaneOrdinal", item.ordinal LIMIT 100
      ) heads
    ), continued AS (
      SELECT heads.* FROM touched t
      CROSS JOIN LATERAL (
        SELECT item.* FROM post_discovery_snapshot_items item
        WHERE item."snapshotId" = ${snapshotId} AND item."homeLane" = t.lane
          AND item."homeAuthorKey" = t."authorKey"
          AND item."homeAuthorRank" > t.consumed
          AND item."homeAuthorRank" <= LEAST(2147483647::bigint, t.consumed::bigint + 6)::integer
          AND (item."authorId" IS NULL OR NOT (item."authorId" = ANY(${blocked}::text[])))
        ORDER BY item."homeAuthorRank" LIMIT 6
      ) heads
    ), candidates AS (
      SELECT * FROM untouched UNION ALL SELECT * FROM continued
    ), bounded AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY "homeLane" ORDER BY "homeLaneOrdinal", ordinal) AS lane_position
      FROM candidates
    )
    SELECT ordinal,"postId","authorId","announcementSlot","recruitmentCandidate",
      "homeLane","homeAuthorKey","homeAuthorRank","homeAuthorCount","homeLaneOrdinal","homeRole"
    FROM bounded WHERE lane_position <= 100 ORDER BY "homeLane","homeLaneOrdinal",ordinal
  `);
}
