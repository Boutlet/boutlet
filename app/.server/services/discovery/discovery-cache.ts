import { randomUUID } from 'node:crypto';

import Redis from 'ioredis';

import { discoveryHash } from './discovery.core';
import type {
  DiscoverySnapshot,
  DiscoverySnapshotItem,
  DiscoverySnapshotStream,
} from './discovery.types';
import {
  readStoredDiscoveryItems,
  readStoredDiscoverySnapshot,
} from './discovery-snapshot.store';

function cacheNamespace() {
  if (process.env.DISCOVERY_CACHE_NAMESPACE) return process.env.DISCOVERY_CACHE_NAMESPACE;
  try {
    const database = new URL(process.env.POSTGRESQL_URL ?? '');
    return discoveryHash({
      host: database.hostname,
      port: database.port || '5432',
      database: database.pathname,
      schema: database.searchParams.get('schema') ?? 'public',
    }).slice(0, 24);
  } catch {
    return 'local';
  }
}
const PREFIX = `discovery:${cacheNamespace()}:v1:`;
let connection: Promise<Redis> | undefined;
let retryAfter = 0;
const local = new Map<string, DiscoverySnapshot>();
const pending = new Map<string, Promise<DiscoverySnapshot>>();
const MAX_LOCAL_SNAPSHOTS = 256;

async function redis(): Promise<Redis | null> {
  if (!process.env.REDIS_URI || Date.now() < retryAfter) return null;
  if (!connection) {
    const client = new Redis(process.env.REDIS_URI, {
      db: Number(process.env.REDIS_CACHE_DB ?? 2),
      lazyConnect: true,
      connectTimeout: 150,
      commandTimeout: 150,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      autoResendUnfulfilledCommands: false,
      retryStrategy: () => null,
    });
    client.on('error', () => undefined);
    const promise = client
      .connect()
      .then(() => client)
      .catch(() => {
        if (connection === promise) connection = undefined;
        retryAfter = Date.now() + 5000;
        client.disconnect();
        return null;
      });
    connection = promise as Promise<Redis>;
    client.once('end', () => {
      if (connection === promise) connection = undefined;
    });
  }
  return connection;
}
function remember(snapshot: DiscoverySnapshot) {
  for (const [id, value] of local) if (value.expiresAt <= Date.now()) local.delete(id);
  local.set(snapshot.id, snapshot);
  while (local.size > MAX_LOCAL_SNAPSHOTS) local.delete(local.keys().next().value!);
}
export async function readDiscoverySnapshot(
  id: string,
): Promise<DiscoverySnapshot | null> {
  const saved = local.get(id);
  if (saved && saved.expiresAt > Date.now()) return saved;
  try {
    const client = await redis();
    const raw = client ? await client.get(PREFIX + 'snapshot:' + id) : null;
    if (raw) {
      const snapshot = JSON.parse(raw) as DiscoverySnapshot;
      if (snapshot.version === 1 && snapshot.expiresAt > Date.now()) {
        remember(snapshot);
        return snapshot;
      }
    }
  } catch {
    /* Durable PostgreSQL snapshot makes Redis outages transparent. */
  }
  const snapshot = await readStoredDiscoverySnapshot(id);
  if (snapshot) remember(snapshot);
  return snapshot;
}

export async function readDiscoverySnapshotItems(
  snapshot: DiscoverySnapshot,
  after: number,
  stream?: DiscoverySnapshotStream,
): Promise<DiscoverySnapshotItem[]> {
  // New streams cannot reuse cached pages from the legacy two-way reader.
  const suffix =
    typeof stream === 'string'
      ? ':mix:' + stream
      : stream === undefined
        ? ''
        : stream
          ? ':notices'
          : ':ordinary';
  const key = PREFIX + 'items:' + snapshot.id + ':' + after + suffix;
  const client = await redis();
  try {
    const raw = client ? await client.get(key) : null;
    if (raw) return JSON.parse(raw) as DiscoverySnapshotItem[];
  } catch {
    /* Read the immutable ordinal range from PostgreSQL. */
  }
  const rows = await readStoredDiscoveryItems(snapshot.id, after, 100, stream);
  if (client)
    await client
      .set(key, JSON.stringify(rows), 'PX', Math.max(1, snapshot.expiresAt - Date.now()))
      .catch(() => undefined);
  return rows;
}

/** Only candidate IDs/rank metadata are shared. No bodies, signed URLs or viewer state. */
export async function getDiscoverySnapshot(
  key: string,
  freshnessMs: number,
  build: () => Promise<DiscoverySnapshot>,
): Promise<DiscoverySnapshot> {
  const localCurrent = [...local.values()].find(
    (s) => s.key === key && Date.now() - s.createdAt < freshnessMs,
  );
  if (localCurrent) return localCurrent;
  if (pending.has(key)) return pending.get(key)!;
  const work = (async () => {
    let client: Redis | null = null;
    let stale: DiscoverySnapshot | null = null;
    try {
      client = await redis();
      const id = client ? await client.get(PREFIX + 'head:' + key) : null;
      stale = id ? await readDiscoverySnapshot(id) : null;
      if (stale && Date.now() - stale.createdAt < freshnessMs) return stale;
    } catch {
      client = null;
    }
    const token = randomUUID();
    let locked = false;
    try {
      locked =
        !!client &&
        (await client.set(PREFIX + 'lock:' + key, token, 'PX', 15000, 'NX')) === 'OK';
    } catch {
      client = null;
    }
    if (client && !locked) {
      // Another server refreshes this key. Brief stale data is always re-authorized.
      if (stale && Date.now() - stale.createdAt < freshnessMs + 60000) return stale;
      for (let i = 0; i < 5; i++) {
        await new Promise((resolve) => setTimeout(resolve, 80));
        const id = await client.get(PREFIX + 'head:' + key).catch(() => null);
        const ready = id ? await readDiscoverySnapshot(id) : null;
        if (ready && Date.now() - ready.createdAt < freshnessMs) return ready;
      }
    }
    try {
      const snapshot = await build();
      remember(snapshot);
      if (client) {
        try {
          // Old snapshots survive head replacement so pagination never changes ranking.
          await client.set(
            PREFIX + 'snapshot:' + snapshot.id,
            JSON.stringify(snapshot),
            'PX',
            Math.max(1, snapshot.expiresAt - Date.now()),
          );
          await client.set(
            PREFIX + 'head:' + key,
            snapshot.id,
            'PX',
            freshnessMs + 60000 + Math.floor(Math.random() * 5000),
          );
        } catch {
          /* The local bounded fallback still serves this request. */
        }
      }
      return snapshot;
    } finally {
      if (client && locked)
        await client
          .eval(
            "if redis.call('GET',KEYS[1]) == ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",
            1,
            PREFIX + 'lock:' + key,
            token,
          )
          .catch(() => undefined);
    }
  })();
  pending.set(key, work);
  try {
    return await work;
  } finally {
    pending.delete(key);
  }
}
