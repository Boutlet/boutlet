import type { QueryClient, QueryFilters } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';

function isCurrent(client: QueryClient, viewerId: string | null, generation: number) {
  const { session } = getListSession(client);
  return (
    !!viewerId &&
    isListGenerationCurrent(client, generation) &&
    (!session || session.viewerId === viewerId)
  );
}

/** Call after deletion succeeds; pass the generation captured before the request. */
export async function removePostFromCaches(
  client: QueryClient,
  viewerId: string | null,
  postId: string,
  generation = getListSession(client).generation,
): Promise<void> {
  if (!isCurrent(client, viewerId, generation)) return;
  const filters: QueryFilters = { queryKey: ['lists', 'posts', { viewerId }] };
  await client.cancelQueries(filters);
  if (!isCurrent(client, viewerId, generation)) return;
  await createListCacheActions<SafePost, HomePostsResources>(client, filters).remove(
    postId,
  );
}

/** Author blocking hides feed rows while an open detail or preview stays readable. */
export async function removeBlockedAuthorFromFeeds(
  client: QueryClient,
  viewerId: string | null,
  authorId: string,
  generation = getListSession(client).generation,
): Promise<void> {
  if (!isCurrent(client, viewerId, generation)) return;
  const filters: QueryFilters = {
    queryKey: ['lists', 'posts', { viewerId }],
    predicate: (query) => {
      const options = query.queryKey[3];
      if (!options || typeof options !== 'object' || Array.isArray(options)) return false;
      return (
        !('postId' in options) &&
        !('preview' in options) &&
        !('excludeBlockedUsers' in options && options.excludeBlockedUsers === false)
      );
    },
  };
  // Cancellation can revert a fetch to its previous data. Collect IDs afterwards.
  await client.cancelQueries(filters);
  if (!isCurrent(client, viewerId, generation)) return;
  const ids = new Set<string>();
  for (const [, data] of client.getQueriesData<
    InfiniteListData<SafePost, HomePostsResources>
  >(filters)) {
    for (const page of data?.pages ?? []) {
      for (const post of page.items) {
        if (post.authorId === authorId) ids.add(post.id);
      }
    }
  }
  const actions = createListCacheActions<SafePost, HomePostsResources>(client, filters);
  // The shared coordinator keeps these removals through concurrent mutation rollbacks.
  await Promise.all([...ids].map((id) => actions.remove(id)));
}

/** Never seed public caches with the privileged edit-data/save bundle. */
export async function invalidateEditedPost(
  client: QueryClient,
  viewerId: string,
  postId: string,
  generation: number,
): Promise<void> {
  if (!isCurrent(client, viewerId, generation)) return;
  const filters: QueryFilters = { queryKey: ['lists', 'posts', { viewerId }] };
  await client.cancelQueries(filters);
  if (!isCurrent(client, viewerId, generation)) return;
  // Detail's clientLoader can use cached data without checking stale time.
  client.removeQueries({
    ...filters,
    predicate: (query) => {
      const options = query.queryKey[3];
      return (
        !!options &&
        typeof options === 'object' &&
        'postId' in options &&
        options.postId === postId
      );
    },
  });
  void client.invalidateQueries({ ...filters, refetchType: 'active' });
}
