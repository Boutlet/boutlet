import { safeFetch, throwIfAborted, withTimeoutSignal } from '~/lib/fetch';

export const BOUT_CLAIM_PATH = '/activity/claim/bout/giwa-sepolia';
const apiPath = '/api/rewards/bout/giwa-sepolia';
export const boutClaimStatuses = [
  'AVAILABLE',
  'AUTHORIZED',
  'SUBMITTED',
  'CONFIRMED',
  'HELD',
  'UNAVAILABLE',
  'RECONCILING',
] as const;
export type BoutClaimStatus = (typeof boutClaimStatuses)[number];
export type BoutClaimWallet = {
  id: string;
  address: string;
  label: string | null;
  isPrimary: boolean;
};
export type BoutClaimReward = {
  rewardId: string;
  seasonId: string;
  seasonTitle: string;
  amountUnits: string;
  amountAtomic: string;
  claimId: string | null;
  status: BoutClaimStatus;
  recipientAddress: string | null;
  txHash: string | null;
  reason: string | null;
  retryAuthorizationId?: string | null;
};
export type BoutClaimSummary = {
  network: {
    chainId: 91342;
    name: string;
    explorerUrl: string;
    tokenAddress: string;
    gatewayAddress: string;
    tokenSymbol: 'BOUT';
    tokenDecimals: 18;
  };
  enabled: boolean;
  unavailableReason: string | null;
  wallets: BoutClaimWallet[];
  rewards: BoutClaimReward[];
  totals: { availableAtomic: string; pendingAtomic: string; claimedAtomic: string };
};
export class BoutClaimError extends Error {
  constructor(
    public readonly code: string,
    public readonly status?: number,
  ) {
    super(code);
    this.name = 'BoutClaimError';
  }
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
const atomic = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^(0|[1-9]\d{0,77})$/.test(value) &&
  BigInt(value) < 2n ** 256n;
const address = (value: unknown): value is string =>
  typeof value === 'string' && /^0x[\da-fA-F]{40}$/.test(value);
const nullable = (value: unknown) => value === null || typeof value === 'string';
const txHash = (value: unknown) =>
  value === null || (typeof value === 'string' && /^0x[\da-fA-F]{64}$/.test(value));
export function parseBoutClaimSummary(value: unknown): BoutClaimSummary {
  if (
    !record(value) ||
    !record(value.network) ||
    value.network.chainId !== 91342 ||
    value.network.tokenSymbol !== 'BOUT' ||
    value.network.tokenDecimals !== 18 ||
    typeof value.network.name !== 'string' ||
    !address(value.network.tokenAddress) ||
    !address(value.network.gatewayAddress) ||
    typeof value.network.explorerUrl !== 'string' ||
    typeof value.enabled !== 'boolean' ||
    !nullable(value.unavailableReason) ||
    !Array.isArray(value.wallets) ||
    !Array.isArray(value.rewards) ||
    !record(value.totals) ||
    !['availableAtomic', 'pendingAtomic', 'claimedAtomic'].every((key) =>
      atomic(value.totals && (value.totals as Record<string, unknown>)[key]),
    )
  )
    throw new BoutClaimError('invalid-response');
  // The application never navigates to a URL supplied through a transaction hash.
  const explorer = new URL(value.network.explorerUrl);
  if (
    explorer.protocol !== 'https:' ||
    explorer.username ||
    explorer.password ||
    explorer.search ||
    explorer.hash
  )
    throw new BoutClaimError('invalid-response');
  const wallets: BoutClaimWallet[] = value.wallets.map((wallet) => {
    if (
      !record(wallet) ||
      !id(wallet.id) ||
      !address(wallet.address) ||
      !nullable(wallet.label) ||
      typeof wallet.isPrimary !== 'boolean'
    )
      throw new BoutClaimError('invalid-response');
    return {
      id: wallet.id,
      address: wallet.address,
      label: wallet.label as string | null,
      isPrimary: wallet.isPrimary,
    };
  });
  const rewards: BoutClaimReward[] = value.rewards.map((reward) => {
    if (
      !record(reward) ||
      !id(reward.rewardId) ||
      !id(reward.seasonId) ||
      typeof reward.seasonTitle !== 'string' ||
      !atomic(reward.amountUnits) ||
      !atomic(reward.amountAtomic) ||
      !(reward.claimId === null || id(reward.claimId)) ||
      !boutClaimStatuses.includes(reward.status as BoutClaimStatus) ||
      !(reward.recipientAddress === null || address(reward.recipientAddress)) ||
      !txHash(reward.txHash) ||
      !nullable(reward.reason) ||
      !(
        reward.retryAuthorizationId === undefined ||
        reward.retryAuthorizationId === null ||
        id(reward.retryAuthorizationId)
      )
    )
      throw new BoutClaimError('invalid-response');
    return {
      rewardId: reward.rewardId,
      seasonId: reward.seasonId,
      seasonTitle: reward.seasonTitle,
      amountUnits: reward.amountUnits,
      amountAtomic: reward.amountAtomic,
      claimId: reward.claimId as string | null,
      status: reward.status as BoutClaimStatus,
      recipientAddress: reward.recipientAddress as string | null,
      txHash: reward.txHash as string | null,
      reason: reward.reason as string | null,
      retryAuthorizationId: (reward.retryAuthorizationId ?? null) as string | null,
    };
  });
  if (
    new Set(wallets.map((item) => item.id)).size !== wallets.length ||
    new Set(rewards.map((item) => item.rewardId)).size !== rewards.length
  )
    throw new BoutClaimError('invalid-response');
  return {
    network: {
      chainId: 91342,
      name: value.network.name,
      explorerUrl: explorer.href.replace(/\/$/, ''),
      tokenAddress: value.network.tokenAddress,
      gatewayAddress: value.network.gatewayAddress,
      tokenSymbol: 'BOUT',
      tokenDecimals: 18,
    },
    enabled: value.enabled,
    unavailableReason: value.unavailableReason as string | null,
    wallets,
    rewards,
    totals: {
      availableAtomic: value.totals.availableAtomic as string,
      pendingAtomic: value.totals.pendingAtomic as string,
      claimedAtomic: value.totals.claimedAtomic as string,
    },
  };
}
async function request(
  path: string,
  signal: AbortSignal,
  body?: { rewardId: string; userAccountId: string; idempotencyKey: string },
) {
  throwIfAborted(signal);
  const timeout = withTimeoutSignal(60_000, signal);
  try {
    const response = await safeFetch<unknown>(path, {
      method: body ? 'POST' : 'GET',
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      signal: timeout.signal,
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
    throwIfAborted(signal);
    if (!response.ok) {
      const code =
        record(response.data) &&
        record(response.data.error) &&
        typeof response.data.error.message === 'string'
          ? response.data.error.message
          : 'request-failed';
      throw new BoutClaimError(
        response.status === 401 ? 'unauthorized' : code,
        response.status,
      );
    }
    return response.data;
  } finally {
    timeout.cancel();
  }
}
export async function loadBoutClaimSummary(
  signal: AbortSignal,
): Promise<BoutClaimSummary> {
  return parseBoutClaimSummary(await request(apiPath, signal));
}
export async function submitBoutClaim(
  input: { rewardId: string; userAccountId: string; idempotencyKey: string },
  signal: AbortSignal,
): Promise<{ claimId: string; status: string }> {
  if (
    !id(input.rewardId) ||
    !id(input.userAccountId) ||
    !/^[A-Za-z0-9_-]{16,100}$/.test(input.idempotencyKey)
  )
    throw new BoutClaimError('invalid-request', 400);
  const value = await request(`${apiPath}/claims`, signal, input);
  if (!record(value) || !id(value.claimId) || typeof value.status !== 'string')
    throw new BoutClaimError('invalid-response');
  return { claimId: value.claimId, status: value.status };
}
export const isBoutClaimPending = (summary: BoutClaimSummary) =>
  summary.rewards.some((reward) =>
    ['AUTHORIZED', 'SUBMITTED', 'RECONCILING'].includes(reward.status),
  );
export function boutClaimTransactionUrl(summary: BoutClaimSummary, hash: string) {
  return /^0x[\da-fA-F]{64}$/.test(hash)
    ? `${summary.network.explorerUrl}/tx/${hash}`
    : null;
}
const fallbackKeys = new Map<string, string>();
/** Retain the original logical request key across retries/reloads. The durable server claim remains authoritative if storage is unavailable. */
export function boutClaimIdempotencyKey(
  viewerId: string,
  rewardId: string,
  accountId: string,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
  uuid: () => string = () => crypto.randomUUID(),
  retryAuthorizationId?: string,
): string {
  const scope = `bout-claim:giwa-sepolia:${viewerId}:${rewardId}:${accountId}:${retryAuthorizationId ?? 'initial'}`;
  const valid = (value: string | null): value is string =>
    !!value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  try {
    const stored = storage?.getItem(scope);
    if (valid(stored ?? null)) return stored!;
  } catch {
    /* Some private browsers disallow storage. */
  }
  let key = fallbackKeys.get(scope);
  if (!key) {
    key = uuid();
    if (!valid(key)) throw new BoutClaimError('invalid-request');
    fallbackKeys.set(scope, key);
  }
  try {
    storage?.setItem(scope, key);
  } catch {
    /* Server summary/permanent Claim ID still prevents a duplicate payment after reload. */
  }
  return key;
}
/** Only explicit user submission enters this function; polling never queues a new payment. */
export async function claimAvailableBoutRewards({
  accountId,
  signal,
  isCurrent,
  load = loadBoutClaimSummary,
  submit = submitBoutClaim,
  key,
  onProgress,
  retryRewardId,
}: {
  accountId: string;
  signal: AbortSignal;
  isCurrent: () => boolean;
  load?: typeof loadBoutClaimSummary;
  submit?: typeof submitBoutClaim;
  retryRewardId?: string;
  key: (rewardId: string, retryAuthorizationId?: string) => Promise<string>;
  onProgress?: (accepted: number, total: number, summary: BoutClaimSummary) => void;
}) {
  const check = () => {
    throwIfAborted(signal);
    if (!isCurrent()) throw new BoutClaimError('session-changed');
  };
  check();
  let summary = await load(signal);
  check();
  if (!summary.enabled || !summary.wallets.some((wallet) => wallet.id === accountId))
    throw new BoutClaimError('claim-unavailable', 409);
  const recipient = summary.wallets.find((wallet) => wallet.id === accountId)!;
  const rewards = summary.rewards.filter(
    (reward) =>
      reward.status === 'AVAILABLE' &&
      (retryRewardId
        ? reward.rewardId === retryRewardId &&
          reward.reason === 'claim-expired-unsent-retry' &&
          !!reward.retryAuthorizationId &&
          reward.recipientAddress?.toLowerCase() === recipient.address.toLowerCase()
        : reward.reason !== 'claim-expired-unsent-retry'),
  );
  if (retryRewardId && rewards.length !== 1)
    throw new BoutClaimError('claim-unavailable', 409);
  let accepted = 0;
  for (const reward of rewards) {
    check();
    if (!summary.enabled || !summary.wallets.some((wallet) => wallet.id === accountId))
      throw new BoutClaimError('claim-unavailable', 409);
    // Another tab or an operator may have changed a later reward during this batch.
    if (
      summary.rewards.find((item) => item.rewardId === reward.rewardId)?.status !==
      'AVAILABLE'
    )
      continue;
    const idempotencyKey = await key(
      reward.rewardId,
      retryRewardId ? (reward.retryAuthorizationId ?? undefined) : undefined,
    );
    check();
    try {
      await submit(
        { rewardId: reward.rewardId, userAccountId: accountId, idempotencyKey },
        signal,
      );
      check();
      accepted++;
    } catch (cause) {
      check();
      // A lost POST response is not evidence of an unpaid reward. Reconcile first.
      summary = await load(signal);
      check();
      const latest = summary.rewards.find((item) => item.rewardId === reward.rewardId);
      if (
        latest &&
        ['AUTHORIZED', 'SUBMITTED', 'CONFIRMED', 'RECONCILING'].includes(latest.status)
      )
        accepted++;
      else {
        onProgress?.(accepted, rewards.length, summary);
        throw cause;
      }
    }
    summary = await load(signal);
    check();
    onProgress?.(accepted, rewards.length, summary);
    if (!summary.enabled) break;
  }
  return { accepted, total: rewards.length, summary };
}

/** Present actionable guidance without exposing internal policy/RPC codes in the form. */
export function boutClaimReasonKey(reason: string | null): string | null {
  if (!reason || reason === 'claim-expired-unsent-retry') return null;
  if (reason === 'claim-wallet-required') return 'activity.claimWalletRequired';
  if (reason === 'claims-paused') return 'activity.claimServicePaused';
  if (
    [
      'claim-reconciliation-required',
      'claim-execution-held',
      'claim-already-consumed',
    ].includes(reason)
  )
    return 'activity.claimPaymentReview';
  if (reason === 'claim-awaiting-finalized-expiry') return 'activity.claimExpiryChecking';
  if (reason === 'claim-budget-exhausted') return 'activity.claimBudgetUnavailable';
  if (['claim-budget-unconfigured', 'claim-testnet-funding-required'].includes(reason))
    return 'activity.claimFundingPreparing';
  if (reason === 'claim-gas-sponsor-unavailable')
    return 'activity.claimSponsorUnavailable';
  if (['claim-chain-unavailable', 'claim-chain-clock-unavailable'].includes(reason))
    return 'activity.claimNetworkUnavailable';
  if (reason === 'claim-settlement-required') return 'activity.claimSettlementPending';
  if (
    [
      'claim-reward-unavailable',
      'claim-no-payable-reward',
      'claim-reward-not-found',
    ].includes(reason)
  )
    return 'activity.claimRewardUnavailable';
  if (
    [
      'claims-disabled',
      'claim-configuration-invalid',
      'claim-signer-unavailable',
      'claim-signer-mismatch',
      'claim-protocol-migration-required',
      'claim-chain-configuration-mismatch',
      'claim-finality-policy-invalid',
      'claim-distribution-unavailable',
      'claim-funding-rail-unavailable',
      'claim-funding-context-mismatch',
      'claim-domain-mismatch',
      'claim-invalid-conversion',
    ].includes(reason)
  )
    return 'activity.claimServicePreparing';
  return 'activity.claimUnavailable';
}
