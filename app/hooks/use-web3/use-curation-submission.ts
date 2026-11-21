import { useEffect, useState } from 'react';
import { TransactionNotFoundError, TransactionReceiptNotFoundError } from 'viem';
import { usePublicClient } from 'wagmi';
import { giwaSepolia } from 'wagmi/chains';

import {
  reportCurationStakeTransaction,
  reportCurationTransaction,
} from '~/lib/api/curation/curation.api';
import { curationStorageId, type CurationTarget } from '~/lib/api/curation/target';
import {
  captureCurationTransaction,
  clearCurationSubmission,
  CURATION_SUBMISSION_EVENT,
  type CurationSubmission,
  isSafeCurationReceipt,
  readCurationSubmission,
  replaceCurationSubmission,
  storeCurationSubmission,
} from '~/lib/web3/curation-submission';

/** Retry only reporting/chain reads. This monitor never signs or resubmits a transaction. */
export function useCurationSubmission(
  target: CurationTarget,
  accountId: string | undefined,
  onConfirmed: (succeeded: boolean) => void,
) {
  const postId = curationStorageId(target);
  const client = usePublicClient({ chainId: giwaSepolia.id });
  const [pending, setPending] = useState<CurationSubmission | null>(null);
  useEffect(() => {
    let disposed = false;
    let checking = false;
    let search: { hash: string; nextBlock: bigint } | undefined;
    const sync = () => {
      if (!disposed)
        setPending(accountId ? readCurationSubmission(postId, accountId) : null);
    };
    const persist = (before: CurationSubmission, after: CurationSubmission) => {
      if (
        disposed ||
        before === after ||
        readCurationSubmission(postId, before.accountId)?.txHash !== before.txHash
      )
        return;
      storeCurationSubmission(after);
    };
    const finish = (current: CurationSubmission, succeeded: boolean) => {
      if (
        disposed ||
        readCurationSubmission(postId, current.accountId)?.txHash !== current.txHash
      )
        return;
      clearCurationSubmission(current);
      sync();
      onConfirmed(succeeded);
    };
    const check = async () => {
      sync();
      if (!accountId || !client || checking) return;
      let current = readCurationSubmission(postId, accountId);
      if (!current || current.chainId !== giwaSepolia.id) return;
      checking = true;
      try {
        try {
          const original = await client.getTransaction({ hash: current.txHash });
          const captured = captureCurationTransaction(current, original);
          persist(current, captured);
          current = captured;
        } catch (error) {
          if (!(error instanceof TransactionNotFoundError)) throw error;
        }
        const safeBlock = await client.getBlock({ blockTag: 'safe' });
        const expected = current.transaction;
        if (current.replacementTxHash && expected?.nonce !== undefined) {
          const replacement = await client.getTransaction({
            hash: current.replacementTxHash,
          });
          const receipt = await client.getTransactionReceipt({ hash: replacement.hash });
          const [canonical, consumedNonce] = await Promise.all([
            client.getBlock({ blockNumber: receipt.blockNumber }),
            client.getTransactionCount({
              address: expected.from,
              blockNumber: safeBlock.number,
            }),
          ]);
          // A confirmed cancellation/changed intent consumes the old nonce. It is not
          // a successful curation action, and must not be sent to the reporting API.
          if (
            replacement.from.toLowerCase() === expected.from.toLowerCase() &&
            replacement.nonce === expected.nonce &&
            consumedNonce > expected.nonce &&
            isSafeCurationReceipt(receipt, canonical, safeBlock.number)
          )
            finish(current, false);
          return;
        }
        let receipt;
        try {
          receipt = await client.getTransactionReceipt({ hash: current.txHash });
        } catch (error) {
          if (!(error instanceof TransactionReceiptNotFoundError)) throw error;
        }
        if (!receipt && expected?.nonce !== undefined) {
          const consumedNonce = await client.getTransactionCount({
            address: expected.from,
            blockNumber: safeBlock.number,
          });
          if (consumedNonce > expected.nonce) {
            // On reload RPC may no longer return the old hash. Scan bounded batches
            // for its sender/nonce rather than treating nonce consumption as success.
            if (search?.hash !== current.txHash)
              search = { hash: current.txHash, nextBlock: safeBlock.number };
            const lowerBound = expected.submittedAtBlock
              ? BigInt(expected.submittedAtBlock)
              : safeBlock.number > 256n
                ? safeBlock.number - 256n
                : 0n;
            for (let i = 0; i < 8 && search.nextBlock >= lowerBound; i++) {
              const block = await client.getBlock({
                blockNumber: search.nextBlock,
                includeTransactions: true,
              });
              const replacement = block.transactions.find(
                (tx) =>
                  typeof tx !== 'string' &&
                  tx.from.toLowerCase() === expected.from.toLowerCase() &&
                  tx.nonce === expected.nonce,
              );
              if (replacement && typeof replacement !== 'string') {
                const next = replaceCurationSubmission(
                  current,
                  {
                    hash: current.txHash,
                    from: expected.from,
                    to: expected.to,
                    input: expected.data,
                    value: 0n,
                    nonce: expected.nonce,
                  },
                  replacement,
                );
                persist(current, next);
                return;
              }
              search.nextBlock--;
            }
            return;
          }
        }
        const report = await (async () => {
          try {
            return current.action === 'STAKE'
              ? await reportCurationStakeTransaction(target, {
                  accountId,
                  txHash: current.txHash,
                  authorizationId: current.authorizationId!,
                })
              : await reportCurationTransaction(target, {
                  accountId,
                  action: current.action,
                  txHash: current.txHash,
                });
          } catch {
            return null;
          }
        })();
        if (!receipt) return;
        const canonical = await client.getBlock({ blockNumber: receipt.blockNumber });
        if (!isSafeCurationReceipt(receipt, canonical, safeBlock.number)) return;
        // Reverts cannot move funds. Successful transactions must be reported before
        // releasing the local guard; Worker then reconciles the database projection.
        if (receipt.status === 'success' && !report?.ok) return;
        finish(current, receipt.status === 'success');
      } catch {
        /* Pending/indexing/RPC ambiguity retains the hash and duplicate-send guard. */
      } finally {
        checking = false;
      }
    };
    const changed = () => {
      sync();
      void check();
    };
    changed();
    window.addEventListener(CURATION_SUBMISSION_EVENT, changed);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void check();
    }, 5000);
    return () => {
      disposed = true;
      window.removeEventListener(CURATION_SUBMISSION_EVENT, changed);
      window.clearInterval(timer);
    };
  }, [target, postId, accountId, client, onConfirmed]);
  useEffect(() => {
    if (!pending || !accountId || !client || pending.chainId !== giwaSepolia.id) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = async () => {
      try {
        await client.waitForTransactionReceipt({
          hash: pending.txHash,
          checkReplacement: true,
          timeout: 120_000,
          onReplaced: ({ replacedTransaction, transaction }) => {
            const current = readCurationSubmission(postId, accountId);
            if (disposed || !current) return;
            const next = replaceCurationSubmission(
              current,
              replacedTransaction,
              transaction,
            );
            if (next !== current) {
              // The event wakes the reporting monitor only after the new hash is saved.
              storeCurationSubmission(next);
            }
          },
        });
      } catch {
        if (!disposed) timer = setTimeout(() => void watch(), 5000);
      }
    };
    void watch();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
    };
    // Routine polling reads fresh objects from storage; only hash changes restart watching.
  }, [postId, accountId, client, pending?.txHash, pending?.chainId]);
  return pending;
}
