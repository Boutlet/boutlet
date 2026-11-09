import type { Address, Hex } from 'viem';

import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

export type SupportAction = 'STAKE' | 'REQUEST_EXIT' | 'CANCEL_EXIT' | 'FINALIZE_EXIT';
export type CurationAsset = { address: Address; symbol: string; decimals: number };
export type SupportContext = {
  poolId?: string;
  chainId: number;
  vaultAddress: Address;
  postKey: Hex;
  asset: CurationAsset;
};
export type SupportPosition = SupportContext & {
  accountId: string;
  address: Address;
  principalAtomic: string;
  exitPendingAtomic: string;
  exitAvailableAt: string | null;
  exitDelaySeconds?: number;
};
export type CurationOverview = {
  post: { id: string; title: string | null; status: string };
  summary: {
    environment?: string;
    calculatedAt?: string | null;
    participantCount: number;
    supportParticipantCount: number;
    revenueParticipantCount: number;
    scoreBP: number;
    supportScoreBP: number;
    revenueScoreBP: number;
    assets: {
      rail: string;
      chainId: number;
      vaultAddress: Address;
      tokenAddress: Address;
      tokenSymbol: string;
      tokenDecimals: number;
      principalAtomic: string;
      activePrincipalAtomic: string;
      exitPendingAtomic: string;
    }[];
  };
  support: {
    enabled: boolean;
    disabledReason: string | null;
    network: { chainId: number; name: string; explorerUrl?: string };
    vaultAddress: Address | null;
    postKey: Hex;
    asset: CurationAsset | null;
    minStakeAtomic: string | null;
    exitDelaySeconds: number;
    accounts: { id: string; address: Address }[];
    positions: SupportPosition[];
    operations: {
      id: string;
      txHash: Hex;
      prepareId?: string;
      status: string;
      kind: SupportAction;
      chainId?: number;
      accountId?: string;
    }[];
    capabilities: {
      canStake: boolean;
      canRequestExit?: boolean;
      canCancelExit?: boolean;
      canFinalizeExit?: boolean;
    };
  };
  revenue: { available: boolean; disabledReason: string | null; hasPositions?: boolean };
};
export type SupportPreparation = SupportContext & {
  prepareId: string;
  account: { id: string; address: Address };
  action: SupportAction;
  amountAtomic: string | null;
  transaction: { from: Address; to: Address; data: Hex };
  expiresAt: string;
};
const base = (postId: string) => `/api/posts/${encodeURIComponent(postId)}/curation`;
export function getCurationOverview(postId: string, signal?: AbortSignal) {
  return safeFetch<CurationOverview, HandledError>(`${base(postId)}/overview`, {
    credentials: 'include',
    signal,
  });
}
export function prepareSupport(
  postId: string,
  input: {
    accountId: string;
    action: SupportAction;
    amountAtomic?: string;
    poolId?: string;
    idempotencyKey: string;
  },
) {
  return safeFetch<SupportPreparation, HandledError>(`${base(postId)}/support/prepare`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}
export function reportSupport(
  postId: string,
  input: { prepareId: string; accountId: string; txHash: Hex },
) {
  return safeFetch<{ operationId: string; status: string }, HandledError>(
    `${base(postId)}/support/transactions`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
}
