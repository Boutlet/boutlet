import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';
import { webSessionGet } from '~/lib/web-session-fetch';

import type {
  DeletePostResult,
  FindPostResult,
  PublishPostInput,
  PublishPostResult,
  SavePostDraftInput,
  UpsertPostContentResult,
} from './types/post.types';

export async function savePostDraft(input: SavePostDraftInput) {
  const response = await safeFetch<UpsertPostContentResult, HandledError>(
    '/api/posts/draft',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(input),
    },
  );
  return response;
}

export async function deletePost(postId: string) {
  const response = await safeFetch<DeletePostResult, HandledError>(
    `/api/posts/${postId}`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
  );
  return response;
}

export async function publishPost({ postId, channelId }: PublishPostInput) {
  const query = formatQuery({ channelId });
  const response = await safeFetch<PublishPostResult, HandledError>(
    `/api/posts/${postId}${query ? `?${query}` : ''}`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function savePost({
  postId,
  channelId,
  title,
  editorDocument,
}: SavePostDraftInput & { postId: string }) {
  const response = await safeFetch<UpsertPostContentResult, HandledError>(
    `/api/posts/${postId}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ channelId, title, editorDocument }),
    },
  );
  return response;
}

export async function findPost(postId: string) {
  const response = await webSessionGet<FindPostResult, HandledError>(
    `/api/posts/${postId}`,
  );
  return response;
}
