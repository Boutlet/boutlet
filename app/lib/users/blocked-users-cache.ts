import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import { getListSession } from '~/lib/lists/list-session';

import { blockedUsersKey, type BlockedUsersPage } from './blocked-users.api';

export async function updateBlockedUsersCache(
  client: QueryClient,
  viewerId: string,
  generation: number,
  unblockedId?: string,
) {
  const current = () => {
    const state = getListSession(client);
    return state.session?.viewerId === viewerId && state.generation === generation;
  };
  if (!current()) return;
  const queryKey = blockedUsersKey(viewerId);
  await client.cancelQueries({ queryKey });
  if (!current()) return;
  if (unblockedId) {
    client.setQueryData<InfiniteData<BlockedUsersPage, string | null>>(
      queryKey,
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.filter((user) => user.id !== unblockedId),
          })),
        },
    );
    const feeds = {
      queryKey: ['lists', 'posts', { viewerId }],
      predicate: (query: { queryKey: readonly unknown[] }) => {
        const options = query.queryKey[3];
        return (
          !!options &&
          typeof options === 'object' &&
          !('postId' in options) &&
          !('preview' in options) &&
          !('excludeBlockedUsers' in options && options.excludeBlockedUsers === false)
        );
      },
    };
    await client.cancelQueries(feeds);
    if (!current()) return;
    // Discard inactive feeds so back navigation cannot reuse rows removed by blocking.
    client.removeQueries({ ...feeds, type: 'inactive' });
    void client.invalidateQueries({ ...feeds, refetchType: 'active' });
  }
  void client.invalidateQueries({ queryKey });
}
