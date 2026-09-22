import type { ReactionKind } from '@prisma/client';

import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';

import { REACTION_KINDS } from './reaction-meta';
import { isReactionSummary, type ReactionSummary } from './reaction-summary';

export type PostReactionsResponse = {
  postId: string;
  viewerId: string | null;
  summary: ReactionSummary;
  added?: boolean;
  removed?: boolean;
};

export class ReactionSessionChangedError extends Error {
  constructor() {
    super(uiText('posts.yourAccountHasChangedRefreshThePageAndTryAgain_39e5e'));
    this.name = 'ReactionSessionChangedError';
  }
}

export function parsePostReactionsResponse(
  value: unknown,
  postId: string,
  viewerId: string | null,
): PostReactionsResponse {
  if (!value || typeof value !== 'object')
    throw new TypeError(uiText('posts.weCouldnTReadTheReactionResponse_02d26'));
  const data = value as PostReactionsResponse;
  if (
    data.postId !== postId ||
    !(data.viewerId === null || typeof data.viewerId === 'string') ||
    !isReactionSummary(data.summary) ||
    (data.added !== undefined && typeof data.added !== 'boolean') ||
    (data.removed !== undefined && typeof data.removed !== 'boolean')
  )
    throw new TypeError(uiText('posts.weCouldnTReadTheReactionResponse_02d26'));
  if (data.viewerId !== viewerId) throw new ReactionSessionChangedError();
  if (viewerId === null && data.summary.myKinds.length)
    throw new TypeError(uiText('posts.weCouldnTReadTheGuestReactionResponse_07cbd'));
  return data;
}

export async function requestPostReactions(
  postId: string,
  viewerId: string | null,
  signal: AbortSignal,
  change?: { kind: ReactionKind; selected: boolean },
): Promise<PostReactionsResponse> {
  signal.throwIfAborted();
  if (!postId || (change && !REACTION_KINDS.includes(change.kind)))
    throw new TypeError(uiText('posts.theReactionRequestIsnTValid_ddc81'));
  if (change && !viewerId) throw new Error(uiText('posts.logInToLeaveAReaction_481cb'));
  const query = change ? `?kind=${encodeURIComponent(change.kind)}` : '';
  const response = await safeFetch<unknown>(
    `/api/posts/${encodeURIComponent(postId)}/reactions${query}`,
    {
      method: change ? (change.selected ? 'POST' : 'DELETE') : 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'X-Boutlet-Reaction-Viewer': viewerId ?? 'anonymous' },
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    },
  );
  signal.throwIfAborted();
  if (response.ok === false) {
    if (response.cause) throw response.cause;
    if (response.status === 401 || response.status === 409)
      throw new ReactionSessionChangedError();
    throw new Error(uiText('posts.weCouldnTSaveYourReactionPleaseTryAgainShortly_8443c'));
  }
  return parsePostReactionsResponse(response.data, postId, viewerId);
}
