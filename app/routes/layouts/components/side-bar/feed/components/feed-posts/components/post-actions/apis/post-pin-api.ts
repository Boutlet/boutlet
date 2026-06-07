import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

export type PinScope = 'user' | 'channel';

interface PinPostResult {
  pinned: boolean;
}

export async function pinPostApi(postId: string, scope: PinScope) {
  const response = await safeFetch<PinPostResult, HandledError>(
    `/api/posts/${postId}/pins`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        scope,
      }),
    },
  );
  return response;
}

export async function unpinPostApi(postId: string, scope: PinScope) {
  const response = await safeFetch<PinPostResult, HandledError>(
    `/api/posts/${postId}/pins`,
    {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        scope,
      }),
    },
  );
  return response;
}
