import type { QueryClient } from '@tanstack/react-query';

import { type PostViewsResponse, sendPostViews } from './post-views.api';
import { ViewLedger } from './view-ledger';

type Entry = { confirmed: number; floor: number; touched: number };
type Delivery = { attempts: number; readyAt: number };
type Dependencies = {
  claim: (postId: string) => boolean;
  mark: (postId: string, until: number) => void;
  send: (
    ids: string[],
    signal: AbortSignal,
    keepalive?: boolean,
  ) => Promise<PostViewsResponse>;
  now?: () => number;
};
const normalize = (value: number) =>
  Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;

/** Small per-document projection. It never cancels or rewrites a paginated query. */
export class PostViewStore {
  private entries = new Map<string, Entry>();
  private listeners = new Map<string, Set<() => void>>();
  private queue = new Map<string, Delivery>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private active: AbortController | undefined;
  private epoch = 0;
  private now: () => number;

  constructor(private deps: Dependencies) {
    this.now = deps.now ?? Date.now;
  }

  subscribe = (postId: string, listener: () => void) => {
    const listeners = this.listeners.get(postId) ?? new Set();
    listeners.add(listener);
    this.listeners.set(postId, listeners);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.listeners.delete(postId);
    };
  };

  private emit(postId: string) {
    this.listeners.get(postId)?.forEach((listener) => listener());
  }

  getCount = (postId: string, serverCount: number) => {
    const entry = this.entries.get(postId);
    return Math.max(normalize(serverCount), entry?.confirmed ?? 0, entry?.floor ?? 0);
  };

  receive(postId: string, serverCount: number) {
    const before = this.getCount(postId, 0);
    const entry = this.entries.get(postId) ?? {
      confirmed: 0,
      floor: 0,
      touched: this.now(),
    };
    entry.confirmed = Math.max(entry.confirmed, normalize(serverCount));
    entry.touched = this.now();
    this.entries.set(postId, entry);
    if (this.getCount(postId, 0) !== before) this.emit(postId);
    this.prune(postId);
  }

  expose(postId: string, serverCount: number) {
    this.receive(postId, serverCount);
    if (!this.deps.claim(postId)) return false;
    const entry = this.entries.get(postId)!;
    // A fixed target avoids +2 when a refetch already includes our pending view.
    entry.floor = Math.max(entry.floor, entry.confirmed) + 1;
    // Bound offline bursts without delaying the visible counter.
    if (this.queue.size >= 500) this.queue.delete(this.queue.keys().next().value!);
    this.queue.set(postId, { attempts: 0, readyAt: this.now() });
    this.emit(postId);
    this.schedule();
    return true;
  }

  private prune(protectedId?: string) {
    if (this.entries.size <= 2_000) return;
    for (const [id] of [...this.entries].sort((a, b) => a[1].touched - b[1].touched)) {
      if (id !== protectedId && !this.listeners.has(id) && !this.queue.has(id))
        this.entries.delete(id);
      if (this.entries.size <= 2_000) break;
    }
  }

  private schedule(delay = 400) {
    if (this.timer || this.active || !this.queue.size) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.flush();
    }, delay);
  }

  async flush(keepalive = false) {
    if (this.active || !this.queue.size) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    const batch = [...this.queue]
      .filter(([, item]) => keepalive || item.readyAt <= this.now())
      .slice(0, 20);
    if (!batch.length) {
      this.schedule(
        Math.max(
          50,
          Math.min(...[...this.queue.values()].map((item) => item.readyAt)) - this.now(),
        ),
      );
      return;
    }
    for (const [id] of batch) this.queue.delete(id);
    const controller = new AbortController();
    this.active = controller;
    const epoch = this.epoch;
    const retry = (id: string, item: Delivery) => {
      if (item.attempts >= 3 || keepalive) return;
      this.queue.set(id, {
        attempts: item.attempts + 1,
        readyAt: this.now() + 500 * 2 ** item.attempts,
      });
    };
    try {
      let result = await this.deps.send(
        batch.map(([id]) => id),
        controller.signal,
        keepalive,
      );
      if (epoch !== this.epoch) return;
      // New cookies must make a round trip before counting; retry exactly once here.
      if (result.sessionInitialized && !keepalive) {
        result = await this.deps.send(
          batch.map(([id]) => id),
          controller.signal,
          false,
        );
      }
      if (epoch !== this.epoch) return;
      if (result.sessionInitialized) return;
      const byId = new Map(result.results.map((item) => [item.postId, item]));
      for (const [id, delivery] of batch) {
        const item = byId.get(id);
        if (!item || item.status === 'pending') {
          retry(id, delivery);
          continue;
        }
        if (item.viewCount !== undefined) this.receive(id, item.viewCount);
        if (item.dedupeUntil) this.deps.mark(id, item.dedupeUntil);
        // Keep the instant projection in this document even on a duplicate/no-op.
        // Reload starts from Server; no speculative value is persisted as data.
      }
    } catch {
      if (epoch === this.epoch) for (const [id, delivery] of batch) retry(id, delivery);
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.schedule(50);
      }
    }
  }

  reset() {
    this.epoch++;
    this.active?.abort();
    this.active = undefined;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.queue.clear();
    this.entries.clear();
    for (const id of this.listeners.keys()) this.emit(id);
  }
}

const stores = new WeakMap<QueryClient, PostViewStore>();
let ledger: ViewLedger | undefined;
function browserLedger() {
  if (!ledger) {
    let storage: Storage | undefined;
    try {
      storage = window.localStorage;
    } catch {
      /* Memory fallback. */
    }
    ledger = new ViewLedger(storage);
  }
  return ledger;
}

export function getPostViewStore(client: QueryClient) {
  let store = stores.get(client);
  if (!store) {
    store = new PostViewStore({
      claim: (id) => browserLedger().claim(id),
      mark: (id, until) => browserLedger().mark(id, until),
      send: sendPostViews,
    });
    stores.set(client, store);
  }
  return store;
}

export function resetPostViews(client: QueryClient) {
  stores.get(client)?.reset();
}
