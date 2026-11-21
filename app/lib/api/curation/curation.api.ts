import type { PostCurationPositionStatus } from '@prisma/client';
import type { Hex } from 'viem';

import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import { curationApiPath, type CurationTarget } from './target';
import type {
  CurationPositionListItem,
  CurationPositionOrder,
  CurationPositionsResult,
  CurationTransactionAction,
  CurationTransactionResult,
  PostCurationDetails,
  StakeAuthorizationResult,
} from './types/curation.types';

export function curationDetails(
  target: CurationTarget,
  options?: { accountId?: string; signal?: AbortSignal },
) {
  const query = formatQuery({ accountId: options?.accountId });
  return safeFetch<PostCurationDetails, HandledError>(
    `${curationApiPath(target)}${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      signal: options?.signal,
    },
  );
}

export function postCurationPositions(
  target: CurationTarget,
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
    `${curationApiPath(target)}/positions${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      signal: args?.signal,
    },
  );
}

export function createStakeAuthorization(
  target: CurationTarget,
  input: {
    accountId: string;
    amountAtomic: string;
    stakeTokenAddress?: string;
    idempotencyKey: string;
  },
) {
  return safeFetch<StakeAuthorizationResult, HandledError>(
    `${curationApiPath(target)}/stake-authorizations`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    },
  );
}

export function reportCurationStakeTransaction(
  target: CurationTarget,
  input: {
    accountId: string;
    txHash: Hex;
    authorizationId: string;
  },
) {
  return reportCurationTransaction(target, {
    accountId: input.accountId,
    action: 'STAKE',
    txHash: input.txHash,
    authorizationId: input.authorizationId,
  });
}

export function reportCurationTransaction(
  target: CurationTarget,
  input: {
    accountId: string;
    action: CurationTransactionAction;
    txHash: Hex;
    authorizationId?: string;
  },
) {
  return safeFetch<CurationTransactionResult, HandledError>(
    `${curationApiPath(target)}/transactions`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    },
  );
}

export function myCurationPositions(cursor: string | null, signal: AbortSignal) {
  const query = formatQuery({ limit: 12, cursor: cursor ?? undefined });
  return safeFetch<
    {
      items: Array<
        Pick<CurationPositionListItem, 'id' | 'curatorAddress' | 'status'> & {
          pool: { serviceId: string | null; postId: string | null };
        }
      >;
      cursor: string | null;
    },
    HandledError
  >(`/api/posts/curation/positions?${query}`, {
    credentials: 'include',
    cache: 'no-store',
    signal,
  });
}
