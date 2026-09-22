import { safeFetch } from '~/lib/fetch';

import type { QualifiedPostRead } from './read-policy';

export type PostReadResult = {
  postId: string;
  status: 'counted' | 'duplicate' | 'ignored';
  readCount?: number;
};
export class PostReadRequestError extends Error {
  constructor(public status: number) {
    super('Post read delivery failed');
  }
}
export async function sendPostRead(
  viewerId: string,
  input: QualifiedPostRead,
  signal: AbortSignal,
): Promise<PostReadResult> {
  const response = await safeFetch<PostReadResult>(
    `/api/posts/${encodeURIComponent(input.postId)}/read`,
    {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', 'X-Boutlet-Read-Viewer': viewerId },
      body: JSON.stringify({ source: input.source, visibleMs: input.visibleMs }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    },
  );
  if (!response.ok) throw new PostReadRequestError(response.status);
  const result = response.data;
  if (
    !result ||
    result.postId !== input.postId ||
    !['counted', 'duplicate', 'ignored'].includes(result.status) ||
    (result.status !== 'ignored' &&
      (!Number.isSafeInteger(result.readCount) || result.readCount! < 0))
  )
    throw new TypeError('Invalid post read result');
  return result;
}
