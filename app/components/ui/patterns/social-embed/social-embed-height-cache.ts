export type SocialEmbedHeightIdentity = {
  provider: string;
  postId: string;
  language: string;
  theme: string;
  context?: string;
};

type Entry = { height: number; updatedAt: number };
const MAX_ENTRIES = 200;
const TTL_MS = 30 * 60 * 1000;

/** Natural, unclipped widget heights. Exact render widths must never be extrapolated. */
export class SocialEmbedHeightCache {
  private entries = new Map<string, Entry>();

  constructor(
    private maxEntries = MAX_ENTRIES,
    private ttlMs = TTL_MS,
    private now = () => Date.now(),
  ) {}

  private key(identity: SocialEmbedHeightIdentity, width: number) {
    return JSON.stringify([
      identity.provider,
      identity.postId,
      Math.round(width * 100) / 100,
      identity.language,
      identity.theme,
      identity.context ?? '',
    ]);
  }

  get(identity: SocialEmbedHeightIdentity, width: number): number | undefined {
    if (!Number.isFinite(width) || width <= 0) return;
    const key = this.key(identity, width);
    const entry = this.entries.get(key);
    if (!entry) return;
    if (this.now() - entry.updatedAt >= this.ttlMs) {
      this.entries.delete(key);
      return;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.height;
  }

  set(identity: SocialEmbedHeightIdentity, width: number, height: number) {
    // SDK frames may briefly be 0/1px tall while bootstrapping or being detached.
    if (
      !Number.isFinite(width) ||
      width <= 0 ||
      !Number.isFinite(height) ||
      height < 100 ||
      height > 40_000
    )
      return;
    const key = this.key(identity, width);
    this.entries.delete(key);
    this.entries.set(key, { height, updatedAt: this.now() });
    while (this.entries.size > this.maxEntries)
      this.entries.delete(this.entries.keys().next().value!);
  }
}

const caches = new WeakMap<Window, SocialEmbedHeightCache>();

/** Browser-scoped memory only: never shares post geometry between SSR requests. */
export function getSocialEmbedHeightCache(browser: Window): SocialEmbedHeightCache {
  let cache = caches.get(browser);
  if (!cache) {
    cache = new SocialEmbedHeightCache();
    caches.set(browser, cache);
  }
  return cache;
}
