import { searchDiscoveryPosts } from '~/.server/services/discovery/discovery-posts.service';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

import { toHomePostsPage } from './home-posts.dto';

export async function loadDiscoveryFeedPage({
  scope,
  filters,
  cursor = null,
  signal,
}: {
  scope: HomePostsScope;
  filters: PostListFilters;
  cursor?: string | null;
  signal: AbortSignal;
}): Promise<HomePostsPage> {
  if (!filters.discovery) throw new TypeError('Discovery filters are required');
  signal.throwIfAborted();
  const result = await searchDiscoveryPosts({
    ...filters.discovery,
    userId: scope.viewerId ?? undefined,
    limit: filters.limit ?? 20,
    cursor,
    signal,
  });
  signal.throwIfAborted();
  return toHomePostsPage(result);
}
