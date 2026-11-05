import type { QueryClient } from '@tanstack/react-query';

import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import { createPostCacheActions, postCacheFilters } from '~/lib/posts/home-posts-cache';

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
  const filters = postCacheFilters({ viewerId });
  await client.cancelQueries(filters);
  if (!isCurrent(client, viewerId, generation)) return;
  await createPostCacheActions(client, { viewerId }).remove(postId);
}

/** Author blocking hides feed rows while an open detail or preview stays readable. */
export async function removeBlockedAuthorFromFeeds(
  client: QueryClient,
  viewerId: string | null,
  authorId: string,
  generation = getListSession(client).generation,
): Promise<void> {
  if (!isCurrent(client, viewerId, generation)) return;
  const filters = postCacheFilters({ viewerId }, { feedsOnly: true });
  // Cancellation can revert a fetch to its previous data. Collect IDs afterwards.
  await client.cancelQueries(filters);
  if (!isCurrent(client, viewerId, generation)) return;
  const ids = new Set<string>();
  const actions = createPostCacheActions(client, { viewerId }, { feedsOnly: true });
  for (const [, data] of actions.getData()) {
    for (const page of data?.pages ?? []) {
      for (const post of page.items) {
        if (post.authorId === authorId) ids.add(post.id);
      }
    }
  }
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
  const filters = postCacheFilters({ viewerId });
  await client.cancelQueries(filters);
  if (!isCurrent(client, viewerId, generation)) return;
  // Detail's clientLoader can use cached data without checking stale time.
  client.removeQueries({
    ...filters,
    predicate: (query) => {
      if (query.queryKey[1] !== 'posts' || !filters.predicate?.(query)) return false;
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
