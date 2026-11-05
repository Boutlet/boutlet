import type { QueryClient, QueryFilters } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import {
  createListCacheActions,
  type ListOperation,
} from '~/lib/lists/list-cache-actions';
import type { InfiniteListData } from '~/lib/lists/types';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';

import type { MarketMixedStory } from './mixed-feed.types';

export type PostCacheScope = Pick<HomePostsScope, 'viewerId'> &
  Partial<Pick<HomePostsScope, 'language'>>;

function wrapPost(post: SafePost): MarketMixedStory {
  return {
    id: `post:${post.id}`,
    kind: 'post',
    publishedAt: post.publishedAt ?? null,
    post,
  };
}

/** Adapt entity mutations without changing a snapshot's membership or news rows. */
function mixedOperation(
  operation: ListOperation<SafePost>,
): ListOperation<MarketMixedStory> {
  if (operation.type === 'remove') return { type: 'remove', id: `post:${operation.id}` };
  if (operation.type === 'insert') {
    return {
      type: 'update',
      id: `post:${operation.item.id}`,
      update: (story) =>
        story.kind === 'post' ? { ...story, post: operation.item } : story,
    };
  }
  if (operation.type === 'replace') {
    return {
      type: 'replace',
      id: `post:${operation.id}`,
      item: wrapPost(operation.item),
      existingOnly: true,
    };
  }
  return {
    type: 'update',
    id: `post:${operation.id}`,
    update: (story) => {
      if (story.kind !== 'post') return story;
      const post =
        typeof operation.update === 'function'
          ? operation.update(story.post)
          : { ...story.post, ...operation.update };
      return { ...story, post: { ...post, id: story.post.id } };
    },
  };
}

export function createMarketMixedPostActions(
  client: QueryClient,
  scope: PostCacheScope,
  filters: Omit<QueryFilters, 'queryKey'> = {},
) {
  const actions = createListCacheActions<MarketMixedStory, HomePostsResources>(client, {
    ...filters,
    queryKey: ['lists', 'market-mixed', scope],
  });
  const apply = (operation: ListOperation<SafePost>) =>
    actions.optimistic(mixedOperation(operation), async () => undefined);

  return {
    insert: (post: SafePost, options?: { position?: 'start' | 'end' }) =>
      apply({ type: 'insert', item: post, ...options }),
    update: (
      id: string,
      update: Extract<ListOperation<SafePost>, { type: 'update' }>['update'],
    ) => apply({ type: 'update', id, update }),
    remove: (id: string) => apply({ type: 'remove', id }),
    replace: (id: string, post: SafePost) => apply({ type: 'replace', id, item: post }),
    optimistic: <Result>(
      operation: ListOperation<SafePost>,
      request: () => Promise<Result>,
      options?: { reconcile?: (result: Result) => ListOperation<SafePost> },
    ) =>
      actions.optimistic(mixedOperation(operation), request, {
        reconcile: options?.reconcile
          ? (result) => mixedOperation(options.reconcile!(result))
          : undefined,
      }),
    // Existing callers enumerate SafePosts (for example when blocking an author).
    getData: (): [
      readonly unknown[],
      InfiniteListData<SafePost, HomePostsResources> | undefined,
    ][] =>
      actions.getData().map(([key, data]) => [
        key,
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.flatMap((story) =>
              story.kind === 'post' ? [story.post] : [],
            ),
          })),
        },
      ]),
  };
}
