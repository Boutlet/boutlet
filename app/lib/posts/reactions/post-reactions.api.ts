import type { ReactionKind } from '@prisma/client';

import { safeFetch } from '~/lib/fetch';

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
    super('계정 정보가 변경되었습니다. 새로고침 후 다시 시도해 주세요.');
    this.name = 'ReactionSessionChangedError';
  }
}

export function parsePostReactionsResponse(
  value: unknown,
  postId: string,
  viewerId: string | null,
): PostReactionsResponse {
  if (!value || typeof value !== 'object')
    throw new TypeError('리액션 응답 형식이 올바르지 않습니다.');
  const data = value as PostReactionsResponse;
  if (
    data.postId !== postId ||
    !(data.viewerId === null || typeof data.viewerId === 'string') ||
    !isReactionSummary(data.summary) ||
    (data.added !== undefined && typeof data.added !== 'boolean') ||
    (data.removed !== undefined && typeof data.removed !== 'boolean')
  )
    throw new TypeError('리액션 응답 형식이 올바르지 않습니다.');
  if (data.viewerId !== viewerId) throw new ReactionSessionChangedError();
  if (viewerId === null && data.summary.myKinds.length)
    throw new TypeError('비로그인 리액션 응답 형식이 올바르지 않습니다.');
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
    throw new TypeError('리액션 요청 형식이 올바르지 않습니다.');
  if (change && !viewerId) throw new Error('로그인 후 반응을 남길 수 있어요.');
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
    throw new Error('반응을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  return parsePostReactionsResponse(response.data, postId, viewerId);
}
