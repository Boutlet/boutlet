import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

import type {
  DeletePostResult,
  FindPostResult,
  PublishPostResult,
  UpsertPostContentResult,
} from './types/post.types';

interface SavePostDraftInput {
  postId?: string;
  title?: string;
  editorDocument: any;
}

export async function savePostDraft(input: SavePostDraftInput) {
  const response = await safeFetch<UpsertPostContentResult, HandledError>(
    '/api/post/draft',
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
    `/api/post/${postId}`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
  );
  return response;
}

export async function publishPost(postId: string) {
  const response = await safeFetch<PublishPostResult, HandledError>(
    `/api/post/${postId}`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function savePost({ postId, title, editorDocument }: SavePostDraftInput) {
  const response = await safeFetch<UpsertPostContentResult, HandledError>(
    `/api/post/${postId}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ title, editorDocument }),
    },
  );
  return response;
}

export async function findPost(postId: string) {
  const response = await safeFetch<FindPostResult, HandledError>(`/api/post/${postId}`, {
    method: 'GET',
    credentials: 'include',
  });
  return response;
}
