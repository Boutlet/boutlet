import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';

export type PostBookmarkResponse = { bookmarked: boolean };

export class BookmarkSessionChangedError extends Error {
  constructor() {
    super(uiText('posts.yourAccountHasChangedRefreshThePageAndTryAgain_39e5e'));
    this.name = 'BookmarkSessionChangedError';
  }
}

/** Keep the existing Fastify bookmark contract; never use a toggle request. */
export async function requestPostBookmark(
  postId: string,
  viewerId: string | null,
  bookmarked: boolean,
  signal: AbortSignal,
): Promise<PostBookmarkResponse> {
  signal.throwIfAborted();
  if (!viewerId) throw new Error(uiText('posts.logInToBookmarkPosts_0a628'));
  if (!postId) throw new TypeError(uiText('posts.theBookmarkRequestIsnTValid_fa17a'));
  const response = await safeFetch<unknown>(
    `/api/posts/${encodeURIComponent(postId)}/bookmark`,
    {
      method: bookmarked ? 'POST' : 'DELETE',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'X-Boutlet-Bookmark-Viewer': viewerId },
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    },
  );
  signal.throwIfAborted();
  if (response.ok === false) {
    if (response.status === 401 || response.status === 409)
      throw new BookmarkSessionChangedError();
    throw new Error(uiText('posts.weCouldnTSaveYourBookmarkPleaseTryAgainShortly_c644e'));
  }
  const data = response.data;
  if (
    !data ||
    typeof data !== 'object' ||
    !('bookmarked' in data) ||
    data.bookmarked !== bookmarked
  )
    throw new TypeError(uiText('posts.weCouldnTReadTheBookmarkResponse_73934'));
  return { bookmarked: data.bookmarked };
}
