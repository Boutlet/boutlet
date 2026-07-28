import type { PostCurationPositionStatus } from '@prisma/client';
import type { Hex } from 'viem';

import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import type {
  CurationActionPrepareResult,
  CurationPositionOrder,
  CurationPositionsResult,
  CurationTransactionAction,
  CurationTransactionResult,
  PostCurationDetails,
  StakeAuthorizationResult,
} from './types/curation.types';

export function postCurationDetails(
  postId: string,
  options?: { accountId?: string; signal?: AbortSignal },
) {
  const query = formatQuery({ accountId: options?.accountId });
  return safeFetch<PostCurationDetails, HandledError>(
    `/api/posts/${postId}/curation${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      signal: options?.signal,
    },
  );
}

export function postCurationPositions(
  postId: string,
  args?: {
    status?: PostCurationPositionStatus;
    orderBy?: CurationPositionOrder;
    limit?: number;
    cursor?: string | null;
    signal?: AbortSignal;
  },
) {
  const query = formatQuery({
    status: args?.status,
    orderBy: args?.orderBy,
    limit: args?.limit,
    cursor: args?.cursor ?? undefined,
  });
  return safeFetch<CurationPositionsResult, HandledError>(
    `/api/posts/${postId}/curation/positions${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      signal: args?.signal,
    },
  );
}

export function createStakeAuthorization(
  postId: string,
  input: {
    accountId: string;
    amountAtomic: string;
    idempotencyKey: string;
  },
) {
  return safeFetch<StakeAuthorizationResult, HandledError>(
    `/api/posts/${postId}/curation/stake-authorizations`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    },
  );
}

export function reportCurationStakeTransaction(
  postId: string,
  input: {
    accountId: string;
    txHash: Hex;
    authorizationId: string;
  },
) {
  return reportCurationTransaction(postId, {
    accountId: input.accountId,
    action: 'STAKE',
    txHash: input.txHash,
    authorizationId: input.authorizationId,
  });
}

export function prepareCurationClaim(postId: string, input: { accountId: string }) {
  return safeFetch<CurationActionPrepareResult, HandledError>(
    `/api/posts/${postId}/curation/claim/prepare`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    },
  );
}

export function prepareCurationUnstake(postId: string, input: { accountId: string }) {
  return safeFetch<CurationActionPrepareResult, HandledError>(
    `/api/posts/${postId}/curation/unstake/prepare`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    },
  );
}

export function reportCurationTransaction(
  postId: string,
  input: {
    accountId: string;
    action: CurationTransactionAction;
    txHash: Hex;
    authorizationId?: string;
  },
) {
  return safeFetch<CurationTransactionResult, HandledError>(
    `/api/posts/${postId}/curation/transactions`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    },
  );
}
