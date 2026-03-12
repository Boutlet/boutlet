import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

interface SavePostDraftInput {
  postId?: string;
  title?: string;
  editorDocument: any;
}

interface SavePostDraftResponse {
  postId: string;
  updatedAt: string;
}

export async function savePostDraft(input: SavePostDraftInput) {
  const response = await safeFetch<SavePostDraftResponse, HandledError>('/post/draft', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  return response;
}
