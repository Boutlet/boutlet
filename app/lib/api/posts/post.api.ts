import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

import type {
  DeletePostResult,
  FindPostResult,
  PublishPostResult,
  UpsertPostContentResult,
} from './types/post.types';

interface SavePostDraftInput {
  channelId?: string;
  postId?: string;
  title?: string;
  editorDocument: any;
}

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

export async function publishPost(postId: string) {
  const response = await safeFetch<PublishPostResult, HandledError>(
    `/api/posts/${postId}`,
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
}: SavePostDraftInput) {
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
  const response = await safeFetch<FindPostResult, HandledError>(`/api/posts/${postId}`, {
    method: 'GET',
    credentials: 'include',
  });
  return response;
}
