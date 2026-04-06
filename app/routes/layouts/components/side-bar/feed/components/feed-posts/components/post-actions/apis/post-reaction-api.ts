import type { ReactionKind } from '@prisma/client';

import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import type { ReactionCreateResponse } from './types/reaction-api.types';

interface CreateOrDeletePostReactionArgs {
  postId: string;
  kind: ReactionKind;
}

export async function createPostReaction(args: CreateOrDeletePostReactionArgs) {
  const query = formatQuery({
    kind: args.kind,
  });
  const response = await safeFetch<ReactionCreateResponse, HandledError>(
    `/api/posts/${args.postId}/reactions?${query}`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function deletePostReaction(args: CreateOrDeletePostReactionArgs) {
  const query = formatQuery({
    kind: args.kind,
  });
  const response = await safeFetch<ReactionCreateResponse, HandledError>(
    `/api/posts/${args.postId}/reactions?${query}`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
  );
  return response;
}
