import type { QueryClient } from '@tanstack/react-query';

import { PostReadRequestError, sendPostRead } from './post-reads.api';
import type { QualifiedPostRead } from './read-policy';

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
    if (signal.aborted) finish();
  });
}
/** Only server-acknowledged reads are deduplicated; a reset aborts old-account delivery. */
export class PostReadStore {
  private seen = new Set<string>();
  private pending = new Map<string, Promise<void>>();
  private abort = new AbortController();
  constructor(
    private send = sendPostRead,
    private wait = delay,
  ) {}
  record(
    viewerId: string,
    input: QualifiedPostRead,
    isCurrent: () => boolean,
  ): Promise<void> {
    if (!isCurrent() || this.abort.signal.aborted) return Promise.resolve();
    const key = `${viewerId}:${input.postId}`;
    if (this.seen.has(key)) return Promise.resolve();
    const pending = this.pending.get(key);
    if (pending) return pending;
    const request = this.deliver(viewerId, input, isCurrent, key).finally(() =>
      this.pending.delete(key),
    );
    this.pending.set(key, request);
    return request;
  }
  private async deliver(
    viewerId: string,
    input: QualifiedPostRead,
    isCurrent: () => boolean,
    key: string,
  ) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!isCurrent() || this.abort.signal.aborted) return;
      try {
        const result = await this.send(viewerId, input, this.abort.signal);
        if (isCurrent() && !this.abort.signal.aborted && result.status !== 'ignored')
          this.seen.add(key);
        return;
      } catch (error) {
        if (
          !isCurrent() ||
          this.abort.signal.aborted ||
          (error instanceof PostReadRequestError &&
            error.status < 500 &&
            error.status !== 429) ||
          error instanceof TypeError
        )
          return;
        if (attempt < 2) await this.wait(1000 * (attempt + 1), this.abort.signal);
      }
    }
  }
  dispose() {
    this.abort.abort();
    this.seen.clear();
    this.pending.clear();
  }
}
const stores = new WeakMap<QueryClient, PostReadStore>();
export function getPostReadStore(client: QueryClient) {
  let store = stores.get(client);
  if (!store) {
    store = new PostReadStore();
    stores.set(client, store);
  }
  return store;
}
export function resetPostReads(client: QueryClient) {
  stores.get(client)?.dispose();
  stores.delete(client);
}
