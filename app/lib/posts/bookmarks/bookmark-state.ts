import type { SafePost } from '~/common/types/data.types';

export type BookmarkState = { bookmarked: boolean; count: number };

export function getPostBookmarkState(
  post: Pick<SafePost, 'bookmarks' | 'bookmarkCount'>,
  viewerId: string | null,
): BookmarkState {
  return {
    bookmarked: Boolean(
      viewerId && post.bookmarks?.some(({ userId }) => userId === viewerId),
    ),
    count: Number.isFinite(post.bookmarkCount)
      ? Math.max(0, Math.floor(post.bookmarkCount))
      : 0,
  };
}

/** Explicit selection makes replaying optimistic layers idempotent. */
export function applyBookmarkSelection(
  state: BookmarkState,
  bookmarked: boolean,
): BookmarkState {
  if (state.bookmarked === bookmarked) return state;
  return { bookmarked, count: Math.max(0, state.count + (bookmarked ? 1 : -1)) };
}

export function updatePostBookmark(
  post: SafePost,
  viewerId: string,
  bookmarked: boolean,
): SafePost {
  const state = applyBookmarkSelection(getPostBookmarkState(post, viewerId), bookmarked);
  return {
    ...post,
    bookmarkCount: state.count,
    bookmarks: bookmarked ? [{ userId: viewerId }] : [],
  };
}
