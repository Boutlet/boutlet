import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

import type {
  PostEditorSaveInput,
  PostEditorSaveResult,
} from '../types/post-editor.types';

export async function savePostDraft(input: PostEditorSaveInput) {
  const response = await safeFetch<PostEditorSaveResult, HandledError>(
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
