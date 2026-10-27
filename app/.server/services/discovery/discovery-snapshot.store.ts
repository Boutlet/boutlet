import { randomUUID } from 'node:crypto';

import { Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

import { DiscoveryBusyError, discoverySnapshotPolicy } from './discovery.core';
import type {
  DiscoverySnapshot,
  DiscoverySnapshotItem,
  DiscoverySnapshotStream,
} from './discovery.types';

const db = () => prisma;
type StoredSnapshot = Omit<DiscoverySnapshot, 'version' | 'createdAt' | 'expiresAt'> & {
  createdAt: Date;
  expiresAt: Date;
};
const normalize = (row: StoredSnapshot): DiscoverySnapshot => ({
  ...row,
  version: 1,
  createdAt: row.createdAt.getTime(),
  expiresAt: row.expiresAt.getTime(),
});

export async function readStoredDiscoverySnapshot(
  id: string,
): Promise<DiscoverySnapshot | null> {
  const rows = await db().$queryRaw<StoredSnapshot[]>(
    Prisma.sql`SELECT * FROM post_discovery_snapshots WHERE id = ${id} AND "expiresAt" > NOW()`,
  );
  return rows[0] ? normalize(rows[0]) : null;
}

/** INSERT SELECT keeps archive-size ranking inside PostgreSQL, not application/Redis memory. */
export async function materializeDiscoverySnapshot(
  key: string,
  filterHash: string,
  freshnessMs: number,
  candidates: Prisma.Sql,
  homeMetadata = false,
): Promise<DiscoverySnapshot> {
  // Old readers/heads remain usable while the additive home migration is rolling out.
  const columns = homeMetadata
    ? Prisma.sql`ordinal,"postId","authorId","announcementSlot","recruitmentCandidate","homeLane","homeAuthorKey","homeAuthorRank","homeLaneOrdinal","homeRole","homeAuthorCount"`
    : Prisma.sql`ordinal,"postId","authorId","announcementSlot","recruitmentCandidate"`;
  try {
    return await db().$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe("SET LOCAL statement_timeout = '6000ms'");
        // The same key is built once across Server, WebApp and Worker; the transaction publishes atomically.
        await tx.$queryRaw(
          Prisma.sql`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
        );
        const current = await tx.$queryRaw<StoredSnapshot[]>(
          Prisma.sql`SELECT * FROM post_discovery_snapshots WHERE key = ${key} AND "createdAt" > NOW() - (${freshnessMs} * interval '1 millisecond') AND "expiresAt" > NOW() ORDER BY "createdAt" DESC LIMIT 1`,
        );
        if (current[0]) return normalize(current[0]);
        const policy = discoverySnapshotPolicy(key);
        await checkDiscoverySnapshotCapacity(tx, key);
        const id = randomUUID();
        const now = new Date();
        const expires = new Date(now.getTime() + policy.ttlMs);
        await tx.$executeRaw(
          Prisma.sql`INSERT INTO post_discovery_snapshots (id,key,"filterHash","createdAt","expiresAt",count) VALUES (${id},${key},${filterHash},${now},${expires},0)`,
        );
        const count = await tx.$executeRaw(
          Prisma.sql`INSERT INTO post_discovery_snapshot_items ("snapshotId",${columns}) SELECT ${id}, ${columns} FROM (${candidates}) ranked`,
        );
        await checkDiscoverySnapshotItemBudget(tx, count);
        await tx.$executeRaw(
          Prisma.sql`UPDATE post_discovery_snapshots SET count = ${count} WHERE id = ${id}`,
        );
        return {
          version: 1,
          id,
          key,
          filterHash,
          createdAt: now.getTime(),
          expiresAt: expires.getTime(),
          count,
        };
      },
      { isolationLevel: 'ReadCommitted', maxWait: 2000, timeout: 15000 },
    );
  } catch (error) {
    if (error instanceof DiscoveryBusyError) {
      // Capacity cannot evict an active cursor. A known key may reuse its still-valid ranking.
      const rows = await db().$queryRaw<StoredSnapshot[]>(
        Prisma.sql`SELECT * FROM post_discovery_snapshots WHERE key = ${key} AND "filterHash" = ${filterHash} AND "expiresAt" > NOW() ORDER BY "createdAt" DESC LIMIT 1`,
      );
      if (rows[0]) return normalize(rows[0]);
    }
    throw error;
  }
}

export async function readStoredDiscoveryItems(
  snapshotId: string,
  after: number,
  take = 100,
  stream?: DiscoverySnapshotStream,
): Promise<DiscoverySnapshotItem[]> {
  // Boolean streams retain the two-way contract used by pre-mix cursors.
  const streamFilter =
    stream === undefined
      ? Prisma.empty
      : stream === true || stream === 'announcements'
        ? Prisma.sql`AND "announcementSlot" IS NOT NULL`
        : stream === 'recruitment'
          ? Prisma.sql`AND "announcementSlot" IS NULL AND "recruitmentCandidate" IS TRUE`
          : stream === 'ordinary'
            ? Prisma.sql`AND "announcementSlot" IS NULL AND "recruitmentCandidate" IS NOT TRUE`
            : Prisma.sql`AND "announcementSlot" IS NULL`;
  return db().$queryRaw<DiscoverySnapshotItem[]>(
    Prisma.sql`SELECT ordinal,"postId","authorId","announcementSlot","recruitmentCandidate" FROM post_discovery_snapshot_items WHERE "snapshotId" = ${snapshotId} AND ordinal > ${after} ${streamFilter} ORDER BY ordinal ASC LIMIT ${take}`,
  );
}

/** Keep cursor snapshots immutable. Only expired rows are removed to admit new keys. */
export async function checkDiscoverySnapshotCapacity(
  tx: Pick<Prisma.TransactionClient, '$queryRaw' | '$executeRaw'>,
  key: string,
) {
  const policy = discoverySnapshotPolicy(key);
  await tx.$queryRaw(
    Prisma.sql`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended('discovery:snapshot-admission', 0))`,
  );
  await tx.$executeRaw(
    Prisma.sql`DELETE FROM post_discovery_snapshots WHERE id IN (SELECT id FROM post_discovery_snapshots WHERE "expiresAt" <= NOW() ORDER BY "expiresAt" LIMIT 16)`,
  );
  const rows = await tx.$queryRaw<Array<{ total: number; search: number }>>(
    Prisma.sql`SELECT COUNT(*)::integer AS total, COUNT(*) FILTER (WHERE key LIKE 'search:%')::integer AS search FROM post_discovery_snapshots WHERE "expiresAt" > NOW()`,
  );
  if (
    (rows[0]?.total ?? 0) >= policy.totalCapacity ||
    (policy.search && (rows[0]?.search ?? 0) >= policy.capacity)
  )
    throw new DiscoveryBusyError();
}

/** Count immutable snapshot metadata, never scan all item rows; overflow rolls back the new snapshot. */
export async function checkDiscoverySnapshotItemBudget(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  newCount: number,
) {
  const policy = discoverySnapshotPolicy('public');
  const rows = await tx.$queryRaw<Array<{ count: bigint }>>(
    Prisma.sql`SELECT COALESCE(SUM(count),0)::bigint AS count FROM post_discovery_snapshots WHERE "expiresAt" > NOW()`,
  );
  if (BigInt(rows[0]?.count ?? 0) + BigInt(newCount) > BigInt(policy.itemCapacity))
    throw new DiscoveryBusyError();
}
