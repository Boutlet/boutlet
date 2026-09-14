import { safeFetch } from '~/lib/fetch';

export type PostViewResult = {
  postId: string;
  status: 'counted' | 'duplicate' | 'ignored' | 'pending';
  viewCount?: number;
  dedupeUntil?: number;
};
export type PostViewsResponse = {
  visitorScope: string;
  sessionInitialized?: boolean;
  results: PostViewResult[];
};

export async function sendPostViews(
  postIds: string[],
  signal: AbortSignal,
  keepalive = false,
): Promise<PostViewsResponse> {
  const response = await safeFetch<PostViewsResponse>('/api/posts/views', {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ postIds }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(5_000)]),
    keepalive,
  });
  if (!response.ok) throw new Error('Post view delivery failed');
  const data = response.data;
  if (
    !data ||
    typeof data.visitorScope !== 'string' ||
    !Array.isArray(data.results) ||
    (data.sessionInitialized !== undefined &&
      typeof data.sessionInitialized !== 'boolean')
  ) {
    throw new TypeError('Invalid post view response');
  }
  const ids = new Set(postIds);
  const returned = new Set<string>();
  for (const item of data.results) {
    if (
      !item ||
      !ids.has(item.postId) ||
      returned.has(item.postId) ||
      !['counted', 'duplicate', 'ignored', 'pending'].includes(item.status) ||
      (item.viewCount !== undefined &&
        (!Number.isSafeInteger(item.viewCount) || item.viewCount < 0)) ||
      (item.dedupeUntil !== undefined &&
        (!Number.isFinite(item.dedupeUntil) || item.dedupeUntil < 0))
    ) {
      throw new TypeError('Invalid post view result');
    }
    returned.add(item.postId);
  }
  if (!data.sessionInitialized && returned.size !== ids.size)
    throw new TypeError('Incomplete post view response');
  return data;
}
