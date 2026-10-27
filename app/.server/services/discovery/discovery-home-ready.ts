import { Prisma, type PrismaClient } from '@prisma/client';

type HomeSchemaReader = Pick<PrismaClient, '$queryRaw'>;
type SchemaReadiness = { ready: boolean; expiresAt: number; pending?: Promise<boolean> };
const readiness = new WeakMap<HomeSchemaReader, SchemaReadiness>();
const READY_TTL_MS = 10_000;
const NOT_READY_TTL_MS = 1_000;

/** Deployment can precede its migration. Probe only PostgreSQL catalog metadata
 * so existing immutable discovery readers remain usable until home V4 is ready.
 * Cache per DB object: readiness from one database must never enable another. */
export function isHomeDiscoverySchemaReady(
  database: HomeSchemaReader,
  now = Date.now(),
): Promise<boolean> {
  const cached = readiness.get(database);
  if (cached?.pending) return cached.pending;
  if (cached && cached.expiresAt > now) return Promise.resolve(cached.ready);

  const entry: SchemaReadiness = { ready: false, expiresAt: 0 };
  readiness.set(database, entry);
  // Deferring the probe also handles a synchronously throwing mock/client
  // without leaving a permanently cached resolved in-flight promise behind.
  entry.pending = Promise.resolve().then(async () => {
    let ready = false;
    try {
      const rows = await database.$queryRaw<Array<{ ready: boolean }>>(Prisma.sql`
        SELECT (
          to_regclass('home_discovery_checkpoints') IS NOT NULL
          AND (
            SELECT COUNT(*) FROM pg_attribute
            WHERE attrelid = to_regclass('post_discovery_snapshot_items')
              AND NOT attisdropped
              AND attname IN ('homeLane','homeAuthorKey','homeAuthorRank',
                'homeAuthorCount','homeLaneOrdinal','homeRole')
          ) = 6
          AND (
            SELECT COUNT(*) FROM pg_index
            WHERE indexrelid IN (
              to_regclass('discovery_snapshot_home_seeds_idx'),
              to_regclass('discovery_snapshot_home_author_idx')
            ) AND indisvalid AND indisready
          ) = 2
        ) AS ready
      `);
      ready = rows[0]?.ready === true;
    } catch {
      // Permissions, connectivity and an unapplied migration all use the safe
      // previous reader. A brief negative TTL permits prompt migration rollout.
    }
    entry.ready = ready;
    entry.expiresAt = now + (ready ? READY_TTL_MS : NOT_READY_TTL_MS);
    entry.pending = undefined;
    return ready;
  });
  return entry.pending;
}
