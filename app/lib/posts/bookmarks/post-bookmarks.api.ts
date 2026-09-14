import { safeFetch } from '~/lib/fetch';

export type PostBookmarkResponse = { bookmarked: boolean };

export class BookmarkSessionChangedError extends Error {
  constructor() {
    super('계정 정보가 변경되었습니다. 새로고침 후 다시 시도해 주세요.');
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
  if (!viewerId) throw new Error('북마크를 저장하려면 로그인이 필요해요.');
  if (!postId) throw new TypeError('북마크 요청 형식이 올바르지 않습니다.');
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
    throw new Error('북마크를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  const data = response.data;
  if (
    !data ||
    typeof data !== 'object' ||
    !('bookmarked' in data) ||
    data.bookmarked !== bookmarked
  )
    throw new TypeError('북마크 응답 형식이 올바르지 않습니다.');
  return { bookmarked: data.bookmarked };
}
