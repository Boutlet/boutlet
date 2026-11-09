import type { Address, Hex } from 'viem';

import type { CurationTransactionAction } from './curation';

export type CurationSubmission = {
  postId: string;
  accountId: string;
  chainId: number;
  txHash: Hex;
  action: 'STAKE' | CurationTransactionAction;
  authorizationId?: string;
  transaction?: {
    from: Address;
    to: Address;
    data: Hex;
    nonce?: number;
    /** Block observed before wallet submission; bounds replacement recovery on reload. */
    submittedAtBlock?: string;
  };
  previousTxHashes?: Hex[];
  /** Cancellation / changed calldata: never report this as the requested operation. */
  replacementTxHash?: Hex;
};
export const CURATION_SUBMISSION_EVENT = 'boutlet:curation-submission';
const memory = new Map<string, CurationSubmission>();
const keyFor = (postId: string, accountId: string) =>
  `boutlet:curation-pending:${postId}:${accountId}`;
export function readCurationSubmission(
  postId: string,
  accountId: string,
): CurationSubmission | null {
  const key = keyFor(postId, accountId);
  try {
    const value = JSON.parse(
      sessionStorage.getItem(key) ?? 'null',
    ) as CurationSubmission | null;
    if (
      value?.postId === postId &&
      value.accountId === accountId &&
      /^0x[0-9a-f]{64}$/i.test(value.txHash)
    )
      return value;
  } catch {
    /* In-memory recovery still works if storage is unavailable. */
  }
  return memory.get(key) ?? null;
}
/** Retain a broadcast hash before HTTP reporting, so an interrupted response cannot trigger a second wallet send. */
export function storeCurationSubmission(value: CurationSubmission) {
  const key = keyFor(value.postId, value.accountId);
  memory.set(key, value);
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* See read fallback. */
  }
  if (typeof window !== 'undefined')
    window.dispatchEvent(new Event(CURATION_SUBMISSION_EVENT));
}
export function clearCurationSubmission(value: CurationSubmission) {
  const key = keyFor(value.postId, value.accountId);
  if (readCurationSubmission(value.postId, value.accountId)?.txHash !== value.txHash)
    return;
  memory.delete(key);
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* See read fallback. */
  }
  if (typeof window !== 'undefined')
    window.dispatchEvent(new Event(CURATION_SUBMISSION_EVENT));
}

export type CurationSignedTransaction = {
  hash: Hex;
  from: Address;
  to: Address | null;
  input: Hex;
  value: bigint;
  nonce: number;
};
const equal = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Save nonce proof while the original transaction is still available from RPC. */
export function captureCurationTransaction(
  current: CurationSubmission,
  transaction: CurationSignedTransaction,
): CurationSubmission {
  if (
    !equal(current.txHash, transaction.hash) ||
    !transaction.to ||
    transaction.value !== 0n
  )
    return current;
  const expected = current.transaction;
  if (
    expected &&
    (!equal(expected.from, transaction.from) ||
      !equal(expected.to, transaction.to) ||
      !equal(expected.data, transaction.input) ||
      (expected.nonce !== undefined && expected.nonce !== transaction.nonce))
  )
    return current;
  if (expected?.nonce === transaction.nonce) return current;
  return {
    ...current,
    transaction: {
      ...expected,
      from: transaction.from,
      to: transaction.to,
      data: transaction.input,
      nonce: transaction.nonce,
    },
  };
}

export function replaceCurationSubmission(
  current: CurationSubmission,
  replaced: CurationSignedTransaction,
  replacement: CurationSignedTransaction,
): CurationSubmission {
  if (
    !equal(current.txHash, replaced.hash) ||
    equal(current.txHash, replacement.hash) ||
    equal(current.replacementTxHash, replacement.hash)
  )
    return current;
  const captured = captureCurationTransaction(current, replaced);
  const expected = captured.transaction;
  if (
    !expected ||
    expected.nonce === undefined ||
    !equal(expected.from, replaced.from) ||
    !equal(expected.to, replaced.to) ||
    !equal(expected.data, replaced.input) ||
    expected.nonce !== replaced.nonce ||
    replaced.value !== 0n ||
    replacement.nonce !== replaced.nonce ||
    !equal(replacement.from, expected.from)
  )
    return current;
  const sameIntent =
    equal(replacement.to, expected.to) &&
    equal(replacement.input, expected.data) &&
    replacement.value === 0n;
  if (!sameIntent) return { ...captured, replacementTxHash: replacement.hash };
  return {
    ...captured,
    txHash: replacement.hash,
    previousTxHashes: [...(current.previousTxHashes ?? []), current.txHash],
    replacementTxHash: undefined,
  };
}

/** Confirm the exact receipt on the canonical chain; confirmations alone do not prove this. */
export function isSafeCurationReceipt(
  receipt: { blockNumber: bigint; blockHash: Hex },
  canonicalBlock: { number: bigint | null; hash: Hex | null },
  safeHead: bigint,
) {
  return (
    receipt.blockNumber === canonicalBlock.number &&
    equal(receipt.blockHash, canonicalBlock.hash) &&
    safeHead >= receipt.blockNumber
  );
}
