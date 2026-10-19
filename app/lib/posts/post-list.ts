import type { PostsListArgs } from '~/lib/api/posts/types/post.types';

import type { DiscoveryPostFilters } from './discovery-posts';
import { HOME_POSTS_QUERY, type HomePostsScope } from './home-posts.types';

export type PostListFilters = Omit<PostsListArgs, 'cursor'> & {
  discovery?: DiscoveryPostFilters;
  /** Web-owned, fixed-size recommended Signal preview; never sent to the posts API. */
  participationPreview?: true;
};
export const postListKey = (
  scope: HomePostsScope,
  filters: PostListFilters = HOME_POSTS_QUERY,
) => ['lists', 'posts', scope, filters] as const;
export const BOOKMARK_POSTS_FILTER = {
  onlyBookmarked: true,
  orderBy: 'latest-bookmark',
  limit: 20,
  excludeBlockedUsers: true,
} as const satisfies PostListFilters;

export const userPostsFilter = (authorId: string): PostListFilters => ({
  authorId,
  orderBy: 'desc',
  limit: 20,
  excludeBlockedUsers: false,
});
export const userPinnedPostsFilter = (authorId: string): PostListFilters => ({
  authorId,
  orderBy: 'desc',
  limit: 5,
  excludeBlockedUsers: false,
  onlyPinned: true,
  pinScope: 'user',
});

/** Pins lead the same feed; overlapping regular pages must not render them twice. */
export function mergePinnedPosts<T extends { id: string }>(pinned: T[], posts: T[]): T[] {
  const seen = new Set<string>();
  return [...pinned, ...posts].filter((post) => {
    if (seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
}
