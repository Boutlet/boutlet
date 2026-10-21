import type { SafePost } from '~/common/types/data.types';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import type { News } from '~/lib/warehouse/types/news/news.types';
import type { WarehouseItemsData } from '~/lib/warehouse/types/warehouse.types';

export type CombinedStory =
  | { id: string; kind: 'post'; publishedAt: string | null; post: SafePost }
  | { id: string; kind: 'news'; publishedAt: string; news: News };

type StoryOrder = { headRevision: string; ids: string[]; updatedAt: number };
const orderCaches = new WeakMap<object, Map<string, StoryOrder>>();
const ORDER_CACHE_LIMIT = 32;
const ORDER_CACHE_TTL = 30 * 60 * 1000;

function storyTimestamp(story: CombinedStory) {
  const timestamp = story.publishedAt ? Date.parse(story.publishedAt) : NaN;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

/** Gather the current source snapshots chronologically. orderMarketStories
 * preserves discovered IDs and appends only the new records from this ordering. */
export function mergeMarketStories(
  postPages: Pick<HomePostsPage, 'items'>[] = [],
  newsPages: WarehouseItemsData<News>[] = [],
): CombinedStory[] {
  const stories: CombinedStory[] = [
    ...postPages.flatMap((page) =>
      page.items.map(
        (post): CombinedStory => ({
          id: `post:${post.id}`,
          kind: 'post',
          publishedAt: post.publishedAt,
          post,
        }),
      ),
    ),
    ...newsPages.flatMap((page) =>
      page.items.map(
        (news): CombinedStory => ({
          id: `news:${news.id}`,
          kind: 'news',
          publishedAt: news.publishedAt,
          news,
        }),
      ),
    ),
  ];
  const seen = new Set<string>();
  return stories
    .sort((a, b) => storyTimestamp(b) - storyTimestamp(a) || a.id.localeCompare(b.id))
    .filter((story) => {
      if (seen.has(story.id)) return false;
      seen.add(story.id);
      return true;
    });
}

export function readMarketStoryOrder(
  client: object,
  scopeKey: string,
  headRevision: string,
  now = Date.now(),
): readonly string[] | undefined {
  const order = orderCaches.get(client)?.get(scopeKey);
  return order &&
    order.headRevision === headRevision &&
    now - order.updatedAt < ORDER_CACHE_TTL
    ? order.ids
    : undefined;
}

/** Store IDs only, scoped to the QueryClient/viewer/asset/filter. This survives
 * a tab switch or back navigation without retaining private post records. */
export function rememberMarketStoryOrder(
  client: object,
  scopeKey: string,
  headRevision: string,
  stories: readonly CombinedStory[],
  now = Date.now(),
) {
  let cache = orderCaches.get(client);
  if (!cache) {
    cache = new Map();
    orderCaches.set(client, cache);
  }
  for (const [key, order] of cache)
    if (now - order.updatedAt >= ORDER_CACHE_TTL) cache.delete(key);
  cache.delete(scopeKey);
  cache.set(scopeKey, {
    headRevision,
    ids: stories.map((story) => story.id),
    updatedAt: now,
  });
  while (cache.size > ORDER_CACHE_LIMIT) cache.delete(cache.keys().next().value!);
}

/** Rehydrate every ID from the current query snapshot so deletions, blocks, and
 * optimistic edits remain visible immediately even while another source loads. */
export function orderMarketStories(
  stories: readonly CombinedStory[],
  order: readonly string[] | undefined,
  holdNewItems: boolean,
): CombinedStory[] {
  if (!order) return [...stories];
  const current = new Map(stories.map((story) => [story.id, story]));
  const ordered = order.flatMap((id) => {
    const story = current.get(id);
    current.delete(id);
    return story ? [story] : [];
  });
  return holdNewItems ? ordered : [...ordered, ...current.values()];
}
