import { randomUUID } from 'node:crypto';

import type { MarketMixedPage, MarketMixedStory } from '~/lib/markets/mixed-feed.types';
import type { MarketRange } from '~/lib/markets/types';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import type { News } from '~/lib/warehouse/types/news/news.types';

export const MIXED_PAGE_SIZE = 20;
export const MIXED_IDLE_MS = 30 * 60_000;
export const MIXED_HARD_MS = 2 * 60 * 60_000;
const DAY = 24 * 60 * 60_000;
const MAX_SOURCE_READS = 12;
const MAX_PAGES = 200;

export class MarketMixedFeedError extends Error {
  constructor(
    readonly status: 409 | 503,
    readonly code = status === 409
      ? 'MARKET_MIXED_CURSOR_EXPIRED'
      : 'MARKET_MIXED_UNAVAILABLE',
  ) {
    super(code);
  }
}

export type MixedCandidate =
  | { kind: 'post'; id: string; publishedAt: string }
  | { kind: 'news'; id: string; publishedAt: string; news: News; verifiedAt: number };
type SourceState = {
  cursor: string | null;
  buffer: MixedCandidate[];
  exhausted: boolean;
};
type Manifest = { items: MixedCandidate[]; hasMore: boolean };
export type MixedSnapshot = {
  id: string;
  scopeKey: string;
  asOf: number;
  createdAt: number;
  expiresAt: number;
  hardExpiresAt: number;
  posts: SourceState;
  news: SourceState;
  emitted: string[];
  pages: Manifest[];
  bucket: number;
  phase: number;
  borrowed: number;
};
export interface MixedSnapshotStore {
  create(snapshot: MixedSnapshot): Promise<MixedSnapshot>;
  transaction<T>(
    id: string,
    operation: (
      snapshot: MixedSnapshot | null,
      save: (snapshot: MixedSnapshot) => Promise<void>,
    ) => Promise<T>,
  ): Promise<T>;
}
export type MixedLoadArgs = {
  scope: HomePostsScope;
  symbol: string;
  range?: MarketRange;
  cursor?: string | null;
  signal: AbortSignal;
  theme?: 'light' | 'dark';
};
export type MixedSourceArgs = Omit<MixedLoadArgs, 'cursor' | 'theme'> & {
  range: MarketRange;
  requestedRange?: MarketRange;
  cursor: string | null;
  asOf: number;
};
export interface MixedSources {
  posts(
    args: MixedSourceArgs,
  ): Promise<{ items: MixedCandidate[]; cursor: string | null }>;
  news(
    args: MixedSourceArgs,
  ): Promise<{ items: MixedCandidate[]; cursor: string | null }>;
  hydrate(ids: string[], args: MixedLoadArgs): Promise<HomePostsPage>;
  hydrateNews(
    items: Extract<MixedCandidate, { kind: 'news' }>[],
    args: MixedLoadArgs,
  ): Promise<Extract<MixedCandidate, { kind: 'news' }>[]>;
}

export function mixedScopeKey(args: Pick<MixedLoadArgs, 'scope' | 'symbol' | 'range'>) {
  return JSON.stringify([
    args.scope.viewerId,
    args.scope.language,
    args.symbol.toUpperCase(),
    args.range?.from ?? null,
    args.range?.to ?? null,
  ]);
}

/** Every interval is [from, to); even an unbounded feed excludes future items. */
export function mixedRange(range: MarketRange | undefined, asOf: number): MarketRange {
  return { from: range?.from ?? null, to: Math.min(range?.to ?? asOf, asOf) };
}

export function mixedBucket(publishedAt: number, asOf: number) {
  const age = asOf - publishedAt;
  if (age < DAY) return 0;
  if (age < 3 * DAY) return 1;
  if (age < 7 * DAY) return 2;
  return 3 + Math.floor((age - 7 * DAY) / (7 * DAY));
}

const candidateKey = (item: MixedCandidate) => `${item.kind}:${item.id}`;
const encodeCursor = (id: string, page: number) => `mm1.${id}.${page}`;
function decodeCursor(cursor: string): { id: string; page: number } {
  const match = /^mm1\.([A-Za-z0-9_-]{1,100})\.(0|[1-9][0-9]{0,3})$/.exec(cursor);
  if (!match || Number(match[2]) >= MAX_PAGES) throw new MarketMixedFeedError(409);
  return { id: match[1], page: Number(match[2]) };
}

/** Only candidate manifests persist. Hydration always applies the current viewer policy. */
export function createMarketMixedLoader({
  store,
  sources,
  now = Date.now,
}: {
  store: MixedSnapshotStore;
  sources: MixedSources;
  now?: () => number;
}) {
  async function sourcePage(
    kind: 'posts' | 'news',
    state: MixedSnapshot,
    args: MixedLoadArgs,
  ) {
    return sources[kind]({
      ...args,
      range: mixedRange(args.range, state.asOf),
      requestedRange: args.range,
      cursor: state[kind].cursor,
      asOf: state.asOf,
    });
  }

  async function manifest(
    state: MixedSnapshot,
    args: MixedLoadArgs,
    limit = MIXED_PAGE_SIZE,
  ): Promise<Manifest> {
    const selected: MixedCandidate[] = [];
    const emitted = new Set(state.emitted);
    const reads = { posts: 0, news: 0 };
    const bounds = mixedRange(args.range, state.asOf);
    const valid = (item: MixedCandidate) => {
      const time = Date.parse(item.publishedAt);
      return (
        Number.isFinite(time) &&
        time < bounds.to! &&
        (bounds.from === null || time >= bounds.from)
      );
    };
    async function fill(kind: 'posts' | 'news') {
      const source = state[kind];
      while (!source.buffer.length && !source.exhausted) {
        args.signal.throwIfAborted();
        if (++reads[kind] > MAX_SOURCE_READS) throw new MarketMixedFeedError(503);
        const page = await sourcePage(kind, state, args);
        if (page.cursor && page.cursor === source.cursor)
          throw new MarketMixedFeedError(503);
        source.cursor = page.cursor;
        source.exhausted = !page.cursor;
        const seen = new Set<string>();
        source.buffer.push(
          ...page.items
            .filter((item) => {
              const key = candidateKey(item);
              if (
                item.kind !== (kind === 'posts' ? 'post' : 'news') ||
                !valid(item) ||
                emitted.has(key) ||
                seen.has(key)
              )
                return false;
              seen.add(key);
              return true;
            })
            .sort(
              (a, b) =>
                Date.parse(b.publishedAt) - Date.parse(a.publishedAt) ||
                a.id.localeCompare(b.id),
            ),
        );
      }
    }
    while (selected.length < limit) {
      const results = await Promise.allSettled([fill('posts'), fill('news')]);
      args.signal.throwIfAborted();
      if (results.some((result) => result.status === 'rejected'))
        throw new MarketMixedFeedError(503);
      const post = state.posts.buffer[0];
      const news = state.news.buffer[0];
      if (!post && !news) break;
      const postBucket = post
        ? mixedBucket(Date.parse(post.publishedAt), state.asOf)
        : Infinity;
      const newsBucket = news
        ? mixedBucket(Date.parse(news.publishedAt), state.asOf)
        : Infinity;
      const bucket = Math.min(postBucket, newsBucket);
      if (bucket !== state.bucket) {
        state.bucket = bucket;
        state.phase = 0;
      }
      const borrow = bucket === 0 && postBucket === 1 && state.borrowed < 2;
      const hasPost = postBucket === bucket || borrow;
      const hasNews = newsBucket === bucket;
      const kind = hasPost && (state.phase === 0 || !hasNews) ? 'posts' : 'news';
      const item = state[kind].buffer.shift()!;
      if (kind === 'posts' && borrow) state.borrowed++;
      state.phase = (state.phase + 1) % 3;
      const key = candidateKey(item);
      if (emitted.has(key)) continue;
      emitted.add(key);
      selected.push(item);
    }
    state.emitted = [...emitted];
    return {
      items: selected,
      hasMore: ['posts', 'news'].some(
        (kind: 'posts' | 'news') => state[kind].buffer.length || !state[kind].exhausted,
      ),
    };
  }

  function prefetch(state: MixedSnapshot, args: MixedLoadArgs) {
    // Warm at most one candidate batch per source. Never consume a cursor or hydrate.
    const signal = AbortSignal.timeout(2_000);
    for (const kind of ['posts', 'news'] as const) {
      if (!state[kind].exhausted && state[kind].buffer.length < MIXED_PAGE_SIZE)
        void sourcePage(kind, state, { ...args, signal }).catch(() => {});
    }
  }

  return async function loadMarketMixedPage(
    args: MixedLoadArgs,
  ): Promise<MarketMixedPage> {
    args.signal.throwIfAborted();
    let position = args.cursor ? decodeCursor(args.cursor) : null;
    if (!position) {
      const createdAt = now();
      const snapshot = await store.create({
        id: randomUUID(),
        scopeKey: mixedScopeKey(args),
        asOf: createdAt,
        createdAt,
        expiresAt: createdAt + MIXED_IDLE_MS,
        hardExpiresAt: createdAt + MIXED_HARD_MS,
        posts: { cursor: null, buffer: [], exhausted: false },
        news: { cursor: null, buffer: [], exhausted: false },
        emitted: [],
        pages: [],
        bucket: -1,
        phase: 0,
        borrowed: 0,
      });
      position = { id: snapshot.id, page: 0 };
    }
    const { id, page } = position;
    return store.transaction(id, async (saved, save) => {
      args.signal.throwIfAborted();
      if (
        !saved ||
        saved.scopeKey !== mixedScopeKey(args) ||
        saved.expiresAt <= now() ||
        saved.hardExpiresAt <= now() ||
        page > saved.pages.length ||
        (page && !saved.pages[page - 1]?.hasMore)
      )
        throw new MarketMixedFeedError(409);
      const state = structuredClone(saved);
      const existing = state.pages[page];
      const entries: Manifest = existing ?? { items: [], hasMore: true };
      let hydrated: HomePostsPage | null = null;
      const posts = new Map<string, HomePostsPage['items'][number]>();
      const visibleNews = new Map<string, Extract<MixedCandidate, { kind: 'news' }>>();
      let rounds = 0;
      do {
        if (++rounds > MAX_SOURCE_READS) throw new MarketMixedFeedError(503);
        const batch =
          existing ??
          (await manifest(state, args, MIXED_PAGE_SIZE - entries.items.length));
        const ids = batch.items
          .filter((item) => item.kind === 'post')
          .map((item) => item.id);
        let result: HomePostsPage;
        try {
          const hydratedBatch = await Promise.all([
            sources.hydrate(ids, { ...args, range: mixedRange(args.range, state.asOf) }),
            sources.hydrateNews(
              batch.items.filter(
                (item): item is Extract<MixedCandidate, { kind: 'news' }> =>
                  item.kind === 'news',
              ),
              { ...args, range: mixedRange(args.range, state.asOf) },
            ),
          ]);
          result = hydratedBatch[0];
          for (const item of hydratedBatch[1]) visibleNews.set(item.id, item);
        } catch {
          args.signal.throwIfAborted();
          throw new MarketMixedFeedError(503);
        }
        for (const post of result.items) posts.set(post.id, post);
        if (!hydrated) hydrated = result;
        else {
          for (const key of Object.keys(
            result.resources,
          ) as (keyof HomePostsPage['resources'])[])
            Object.assign(hydrated.resources[key], result.resources[key]);
        }
        if (!existing) {
          entries.items.push(
            ...batch.items.flatMap((item): MixedCandidate[] => {
              if (item.kind === 'post') return posts.has(item.id) ? [item] : [];
              const visible = visibleNews.get(item.id);
              return visible ? [visible] : [];
            }),
          );
          entries.hasMore = batch.hasMore;
        }
      } while (!existing && entries.items.length < MIXED_PAGE_SIZE && entries.hasMore);
      args.signal.throwIfAborted();
      entries.items = entries.items.map((item) =>
        item.kind === 'news' ? (visibleNews.get(item.id) ?? item) : item,
      );
      const items: MarketMixedStory[] = entries.items.flatMap(
        (item): MarketMixedStory[] => {
          if (item.kind === 'news') {
            const visible = visibleNews.get(item.id);
            return visible
              ? [
                  {
                    kind: 'news',
                    id: candidateKey(item),
                    publishedAt: item.publishedAt,
                    news: visible.news,
                  },
                ]
              : [];
          }
          const post = posts.get(item.id);
          return post
            ? [
                {
                  kind: 'post',
                  id: candidateKey(item),
                  publishedAt: item.publishedAt,
                  post,
                },
              ]
            : [];
        },
      );
      if (!state.pages[page]) state.pages.push(entries);
      state.expiresAt = Math.min(now() + MIXED_IDLE_MS, state.hardExpiresAt);
      await save(state);
      if (entries.hasMore && page === state.pages.length - 1) prefetch(state, args);
      return {
        items,
        resources: hydrated.resources,
        pageCursor: encodeCursor(id, page),
        nextCursor: entries.hasMore ? encodeCursor(id, page + 1) : null,
        fetchedAt: now(),
        snapshotId: id,
        expiresAt: state.expiresAt,
      };
    });
  };
}
