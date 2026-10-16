import type { PostListFilters } from './post-list';

export const RELATED_POSTS_LIMIT = 3;
export const AUTHOR_POSTS_LIMIT = 3;
export const SIDE_PANEL_RECRUITMENTS_LIMIT = 3;
export const SIDE_PANEL_ISSUES_LIMIT = 4;
export const SIDE_PANEL_ISSUES_FILTER = {
  orderBy: 'three-day-engagement-desc',
  limit: SIDE_PANEL_ISSUES_LIMIT,
  excludeBlockedUsers: true,
} satisfies PostListFilters;

// Fetch one extra candidate because the current post may lead either list.
export const relatedPostsFilter = (channelId: string): PostListFilters => ({
  channelId,
  orderBy: 'weekly-engagement-desc',
  limit: RELATED_POSTS_LIMIT + 1,
  excludeBlockedUsers: true,
});

export const authorOtherPostsFilter = (authorId: string): PostListFilters => ({
  authorId,
  orderBy: 'desc',
  limit: AUTHOR_POSTS_LIMIT + 1,
  excludeBlockedUsers: true,
});

export function selectOtherPosts<T extends { id: string }>(
  posts: T[],
  currentPostId: string,
  limit: number,
): T[] {
  const seen = new Set([currentPostId]);
  const selected: T[] = [];
  for (const post of posts) {
    if (selected.length >= limit) break;
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    selected.push(post);
  }
  return selected;
}
