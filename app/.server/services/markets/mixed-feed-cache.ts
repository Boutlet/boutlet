import { createHash, randomUUID } from 'node:crypto';

import Redis from 'ioredis';

import {
  MarketMixedFeedError,
  type MixedSnapshot,
  type MixedSnapshotStore,
} from './mixed-feed-core';

const CANDIDATE_TTL = 60_000;
const SNAPSHOT_BYTES = 4 * 1024 * 1024;
const LOCK_MS = 30_000;

export function mixedCacheNamespace(environment: NodeJS.ProcessEnv = process.env) {
  let database = '';
  try {
    const url = new URL(environment.POSTGRESQL_URL ?? '');
    database = `${url.host}${url.pathname}?schema=${url.searchParams.get('schema') ?? 'public'}`;
  } catch {
    database = environment.POSTGRESQL_URL ?? 'unconfigured';
  }
  const namespace =
    environment.MARKET_MIXED_CACHE_NAMESPACE ??
    `${environment.NODE_ENV ?? 'development'}:${database}`;
  return `markets:mixed:v1:${createHash('sha256').update(namespace).digest('hex').slice(0, 24)}:`;
}

/** TTL + LRU + byte limits keep the explicitly permitted process fallback bounded. */
export class BoundedMixedMemory<T> {
  private entries = new Map<string, { value: T; expiresAt: number; bytes: number }>();
  private bytes = 0;
  constructor(
    private maxEntries: number,
    private maxBytes: number,
    private now = Date.now,
  ) {}
  get(key: string): T | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.now()) {
      this.delete(key);
      return null;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    return structuredClone(entry.value);
  }
  set(key: string, value: T, expiresAt: number) {
    const bytes = Buffer.byteLength(JSON.stringify(value));
    if (bytes > this.maxBytes) return false;
    this.delete(key);
    this.entries.set(key, { value: structuredClone(value), expiresAt, bytes });
    this.bytes += bytes;
    while (this.entries.size > this.maxEntries || this.bytes > this.maxBytes)
      this.delete(this.entries.keys().next().value!);
    return true;
  }
  delete(key: string) {
    const entry = this.entries.get(key);
    if (entry) this.bytes -= entry.bytes;
    this.entries.delete(key);
  }
  get size() {
    return this.entries.size;
  }
}

/** Serializes concurrent retries; callers work on detached snapshots and commit once. */
export class MemoryMixedSnapshotStore implements MixedSnapshotStore {
  private entries: BoundedMixedMemory<MixedSnapshot>;
  private locks = new Map<string, Promise<void>>();
  constructor(now = Date.now, maxEntries = 128, maxBytes = 32 * 1024 * 1024) {
    this.entries = new BoundedMixedMemory(maxEntries, maxBytes, now);
  }
  async create(snapshot: MixedSnapshot) {
    if (!this.entries.set(snapshot.id, snapshot, snapshot.expiresAt))
      throw new MarketMixedFeedError(503);
    return snapshot;
  }
  async transaction<T>(
    id: string,
    operation: (
      snapshot: MixedSnapshot | null,
      save: (snapshot: MixedSnapshot) => Promise<void>,
    ) => Promise<T>,
  ) {
    const previous = this.locks.get(id) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.locks.set(id, next);
    await previous;
    try {
      const current = this.entries.get(id);
      return await operation(current, async (state) => {
        if (
          Buffer.byteLength(JSON.stringify(state)) > SNAPSHOT_BYTES ||
          !this.entries.set(id, state, state.expiresAt)
        )
          throw new MarketMixedFeedError(current?.pages.length ? 409 : 503);
      });
    } finally {
      release();
      if (this.locks.get(id) === next) this.locks.delete(id);
    }
  }
}

export function mixedCacheKey(parts: unknown[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

/** A separate fail-fast client avoids the job queue's unbounded retry/offline policy. */
export function createMixedFeedCache({
  now = Date.now,
  redis: suppliedRedis,
}: { now?: () => number; redis?: Redis | null } = {}) {
  const prefix = mixedCacheNamespace();
  const memory = new MemoryMixedSnapshotStore(now);
  const candidates = new BoundedMixedMemory<unknown>(256, 8 * 1024 * 1024, now);
  const inFlight = new Map<string, Promise<unknown>>();
  let client = suppliedRedis;
  let connecting: Promise<void> | null = null;
  let unavailableUntil = 0;
  async function redis(): Promise<Redis | null> {
    if (client === null || unavailableUntil > now()) return null;
    if (client === undefined) {
      if (!process.env.REDIS_URI) {
        client = null;
        return null;
      }
      client = new Redis(process.env.REDIS_URI, {
        db: Number(process.env.REDIS_CACHE_DB ?? 2),
        lazyConnect: true,
        enableOfflineQueue: false,
        maxRetriesPerRequest: 0,
        connectTimeout: 400,
        commandTimeout: 400,
        retryStrategy: () => null,
      });
      client.on('error', () => {});
    }
    if (client.status === 'ready') return client;
    if (!connecting)
      connecting = client
        .connect()
        .then(
          () => {},
          () => {
            unavailableUntil = now() + 5_000;
          },
        )
        .finally(() => {
          connecting = null;
        });
    await connecting;
    return (client as Redis).status === 'ready' ? client : null;
  }
  const snapshotKey = (id: string) => `${prefix}snapshot:${id}`;
  const store: MixedSnapshotStore = {
    async create(snapshot) {
      const shared = await redis();
      if (shared) {
        const state = { ...snapshot, id: `r_${snapshot.id}` };
        try {
          await shared.set(
            snapshotKey(state.id),
            JSON.stringify(state),
            'PX',
            Math.max(1, state.expiresAt - now()),
          );
          return state;
        } catch {
          unavailableUntil = now() + 5_000;
        }
      }
      return memory.create({ ...snapshot, id: `m_${snapshot.id}` });
    },
    async transaction<T>(
      id: string,
      operation: (
        snapshot: MixedSnapshot | null,
        save: (snapshot: MixedSnapshot) => Promise<void>,
      ) => Promise<T>,
    ) {
      if (id.startsWith('m_')) return memory.transaction(id, operation);
      const shared = await redis();
      if (!shared) throw new MarketMixedFeedError(503);
      const key = snapshotKey(id);
      const lockKey = `${key}:lock`;
      const token = randomUUID();
      let acquired = false;
      const deadline = Date.now() + 1_200;
      try {
        do {
          acquired = (await shared.set(lockKey, token, 'PX', LOCK_MS, 'NX')) === 'OK';
          if (!acquired) await new Promise((resolve) => setTimeout(resolve, 25));
        } while (!acquired && Date.now() < deadline);
        if (!acquired) throw new MarketMixedFeedError(503);
        let owned = true;
        const renew = setInterval(() => {
          void shared
            .eval(
              "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('pexpire',KEYS[1],ARGV[2]) else return 0 end",
              1,
              lockKey,
              token,
              LOCK_MS,
            )
            .then(
              (result) => {
                if (result !== 1) owned = false;
              },
              () => {
                owned = false;
              },
            );
        }, 5_000);
        renew.unref();
        try {
          const raw = await shared.get(key);
          const state = raw ? (JSON.parse(raw) as MixedSnapshot) : null;
          return await operation(state, async (value) => {
            if (!owned) throw new MarketMixedFeedError(503);
            const payload = JSON.stringify(value);
            if (Buffer.byteLength(payload) > SNAPSHOT_BYTES)
              throw new MarketMixedFeedError(state?.pages.length ? 409 : 503);
            const result = await shared.eval(
              "if redis.call('get',KEYS[1])==ARGV[1] then redis.call('set',KEYS[2],ARGV[2],'PX',ARGV[3]); return 1 else return 0 end",
              2,
              lockKey,
              key,
              token,
              payload,
              Math.max(1, value.expiresAt - now()),
            );
            if (result !== 1) throw new MarketMixedFeedError(503);
          });
        } finally {
          clearInterval(renew);
        }
      } catch (error) {
        if (
          error instanceof MarketMixedFeedError ||
          (error instanceof Error && error.name === 'AbortError')
        )
          throw error;
        throw new MarketMixedFeedError(503);
      } finally {
        if (acquired)
          void shared
            .eval(
              "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end",
              1,
              lockKey,
              token,
            )
            .catch(() => {});
      }
    },
  };

  function waitForCandidate<T>(request: Promise<T>, signal?: AbortSignal): Promise<T> {
    signal?.throwIfAborted();
    if (!signal) return request;
    return new Promise<T>((resolve, reject) => {
      const aborted = () => {
        signal.removeEventListener('abort', aborted);
        reject(signal.reason);
      };
      signal.addEventListener('abort', aborted, { once: true });
      request.then(
        (value) => {
          signal.removeEventListener('abort', aborted);
          resolve(value);
        },
        (error) => {
          signal.removeEventListener('abort', aborted);
          reject(error);
        },
      );
    });
  }

  async function readCandidates<T>(
    parts: unknown[],
    load: (signal: AbortSignal) => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    signal?.throwIfAborted();
    const key = `${prefix}candidate:${mixedCacheKey(parts)}`;
    const local = candidates.get(key);
    if (local !== null) return local as T;
    const pending = inFlight.get(key);
    if (pending) return structuredClone(await waitForCandidate(pending, signal)) as T;
    const request = (async () => {
      // A navigation or speculative prefetch owns only its wait, never the shared
      // source operation. The source has its own finite cancellation budget.
      const sharedSignal = AbortSignal.timeout(8_000);
      const shared = await redis();
      if (shared) {
        try {
          const raw = await shared.get(key);
          if (raw) {
            const value = JSON.parse(raw) as T;
            // Do not extend the shared entry's lifetime when it enters process memory.
            const ttl = await shared.pttl(key);
            if (ttl > 0) {
              candidates.set(key, value, now() + Math.min(ttl, CANDIDATE_TTL));
              return value;
            }
          }
        } catch {
          /* The candidate cache is optional; a real source read follows. */
        }
      }
      const value = await load(sharedSignal);
      sharedSignal.throwIfAborted();
      if (Buffer.byteLength(JSON.stringify(value)) <= 256 * 1024) {
        candidates.set(key, value, now() + CANDIDATE_TTL);
        if (shared)
          await shared
            .set(key, JSON.stringify(value), 'PX', CANDIDATE_TTL)
            .catch(() => {});
      }
      return value;
    })();
    inFlight.set(key, request);
    const finished = () => {
      if (inFlight.get(key) === request) inFlight.delete(key);
    };
    void request.then(finished, finished);
    return structuredClone(await waitForCandidate(request, signal));
  }
  return { store, readCandidates };
}
