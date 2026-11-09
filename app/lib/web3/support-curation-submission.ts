import type { Address, Hex } from 'viem';

import type { SupportPreparation } from '../api/curation/unified-curation.api';

export type SupportSubmission = {
  prepared: SupportPreparation;
  txHash: Hex;
  previousTxHashes?: Hex[];
  /** A different-intent replacement is never reported as a curation transaction. */
  replacementTxHash?: Hex;
};
type TransactionIdentity = {
  hash: Hex;
  from: Address;
  to: Address | null;
  input: Hex;
  value: bigint;
  nonce: number;
};
const equal = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Inspect actual signed transaction fields, not just the wallet's replacement label. */
export function replaceSupportSubmission(
  current: SupportSubmission,
  replaced: TransactionIdentity,
  replacement: TransactionIdentity,
): SupportSubmission {
  if (
    !equal(replaced.hash, current.txHash) ||
    equal(current.replacementTxHash, replacement.hash) ||
    equal(current.txHash, replacement.hash)
  )
    return current;
  const expected = current.prepared.transaction;
  const sameIntent =
    replacement.nonce === replaced.nonce &&
    equal(replaced.from, expected.from) &&
    equal(replaced.to, expected.to) &&
    equal(replaced.input, expected.data) &&
    replaced.value === 0n &&
    equal(replacement.from, expected.from) &&
    equal(replacement.to, expected.to) &&
    equal(replacement.input, expected.data) &&
    replacement.value === 0n;
  if (!sameIntent) return { ...current, replacementTxHash: replacement.hash };
  return {
    ...current,
    txHash: replacement.hash,
    previousTxHashes: [...(current.previousTxHashes ?? []), current.txHash],
    replacementTxHash: undefined,
  };
}

type Operation = { txHash: string; status: string; prepareId?: string };
/** Only the server's canonical-chain result can release the duplicate-send guard. */
export function terminalSupportOperation<T extends Operation>(
  current: SupportSubmission,
  operations: T[],
): T | undefined {
  return operations.find((operation) => {
    if (!['CONFIRMED', 'REVERTED', 'REPLACED'].includes(operation.status)) return false;
    if (equal(operation.txHash, current.txHash)) return true;
    // On reload the server may have already followed a speed-up. Never let an older
    // hash's REPLACED status release the guard for our newer, not-yet-reported hash.
    return (
      operation.prepareId === current.prepared.prepareId &&
      !(current.previousTxHashes ?? []).some((hash) => equal(hash, operation.txHash))
    );
  });
}
