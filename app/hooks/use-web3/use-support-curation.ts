import { useCallback, useEffect, useRef, useState } from 'react';
import { encodeFunctionData, erc20Abi, isAddressEqual } from 'viem';
import { useSendTransaction, useSwitchChain } from 'wagmi';
import { getPublicClient } from 'wagmi/actions';

import {
  prepareSupport,
  reportSupport,
  type SupportAction,
  type SupportContext,
} from '~/lib/api/curation/unified-curation.api';
import {
  SUPPORT_ABI,
  supportCall,
  validateSupportPreparation,
} from '~/lib/web3/support-curation';
import {
  replaceSupportSubmission,
  type SupportSubmission,
} from '~/lib/web3/support-curation-submission';
import { wagmiConfig } from '~/lib/web3/wagmi';

import { useExternalWallet } from './use-external-wallet';
import { assertOperationWallet, requestOperationWallet } from './utils/wallet-operation';

type Pending = SupportSubmission;
const pendingMemory = new Map<string, Pending>();
const storageKey = (postId: string, accountId: string) =>
  `boutlet:support:${postId}:${accountId}`;
function store(key: string, value: Pending | null) {
  if (value) pendingMemory.set(key, value);
  else pendingMemory.delete(key);
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch {
    /* Preserve the broadcast hash in memory even when storage/reporting is unavailable. */
  }
}
export function useSupportCuration(postId: string, accountId: string) {
  const [step, setStep] = useState<
    'idle' | 'preparing' | 'approving' | 'sending' | 'pending'
  >('idle');
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const lock = useRef(false);
  const pendingRef = useRef<Pending | null>(null);
  const { ensureConnection, beginWalletRequest } = useExternalWallet();
  const { mutateAsync: switchChain } = useSwitchChain();
  const { mutateAsync: sendTransaction } = useSendTransaction();
  const key = storageKey(postId, accountId);
  useEffect(() => {
    try {
      const value =
        (JSON.parse(sessionStorage.getItem(key) ?? 'null') as Pending | null) ??
        pendingMemory.get(key) ??
        null;
      const valid =
        value &&
        /^0x[\da-f]{64}$/i.test(value.txHash) &&
        value.prepared?.account?.id === accountId;
      pendingRef.current = valid ? value : null;
      setPending(pendingRef.current);
      setStep(valid ? 'pending' : 'idle');
      setError(null);
    } catch {
      const value = pendingMemory.get(key) ?? null;
      pendingRef.current = value;
      setPending(value);
      setStep(value ? 'pending' : 'idle');
    }
  }, [key, accountId]);
  const complete = useCallback(() => {
    store(key, null);
    pendingRef.current = null;
    setPending(null);
    setStep('idle');
  }, [key]);
  const retryReport = useCallback(async () => {
    const current = pendingRef.current;
    if (!current) return;
    const result = await reportSupport(postId, {
      prepareId: current.prepared.prepareId,
      accountId: current.prepared.account.id,
      txHash: current.txHash,
    });
    if (result.ok === false)
      throw new Error(result.data?.error?.message ?? 'REPORT_PENDING');
    return result.data;
  }, [postId]);
  useEffect(() => {
    if (!pending || pending.prepared.chainId !== 91342) return;
    const client = getPublicClient(wagmiConfig, { chainId: 91342 });
    if (!client) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = async () => {
      try {
        await client.waitForTransactionReceipt({
          hash: pending.txHash,
          checkReplacement: true,
          confirmations: 2,
          timeout: 120_000,
          onReplaced: ({ replacedTransaction, transaction }) => {
            const current = pendingRef.current;
            if (disposed || !current) return;
            const next = replaceSupportSubmission(
              current,
              replacedTransaction,
              transaction,
            );
            if (next === current) return;
            // Persist the new hash before any HTTP request. Reloads must resume the
            // same intent rather than exposing another wallet submission button.
            pendingRef.current = next;
            store(key, next);
            setPending(next);
            if (next.txHash !== current.txHash) {
              void retryReport().catch(() => setError(new Error('REPORT_PENDING')));
            }
            // Cancellation/different calldata only records its replacement hash.
            // Worker must prove nonce consumption at the safe head before clearing.
          },
        });
      } catch {
        // RPC/timeouts and replacements missed during reload keep the guard intact.
        // Server/Worker independently recover nonce consumption and terminal status.
        if (!disposed) timer = setTimeout(() => void watch(), 5000);
      }
    };
    void watch();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
    };
  }, [pending, key, retryReport]);
  const execute = async (
    input: SupportContext & {
      action: SupportAction;
      address: `0x${string}`;
      amountAtomic?: string;
    },
  ) => {
    if (lock.current || pendingRef.current) throw new Error('TRANSACTION_PENDING');
    lock.current = true;
    setError(null);
    setStep('preparing');
    try {
      // Only supported, locally configured networks are allowed to reach the wallet.
      if (input.chainId !== 91342) throw new Error('UNSUPPORTED_NETWORK');
      const chainId = 91342 as const;
      const client = getPublicClient(wagmiConfig, { chainId });
      if (!client) throw new Error('NETWORK_UNAVAILABLE');
      const wallet = await ensureConnection();
      if (!isAddressEqual(wallet.address, input.address))
        throw new Error('REGISTERED_WALLET_REQUIRED');
      if ((await wallet.connector.getChainId()) !== chainId)
        await requestOperationWallet(wagmiConfig, wallet, beginWalletRequest, () =>
          switchChain({ chainId, connector: wallet.connector }),
        );
      assertOperationWallet(wagmiConfig, wallet, chainId);
      const result = await prepareSupport(postId, {
        accountId,
        action: input.action,
        amountAtomic: input.amountAtomic,
        poolId: input.poolId,
        idempotencyKey: crypto.randomUUID(),
      });
      if (result.ok === false)
        throw new Error(result.data?.error?.message ?? 'PREPARATION_FAILED');
      const prepared = result.data;
      validateSupportPreparation(prepared, { ...input, postId, accountId });
      const token = await client.readContract({
        address: input.vaultAddress,
        abi: SUPPORT_ABI,
        authorizationList: undefined,
        functionName: 'token',
      });
      if (!isAddressEqual(token, input.asset.address)) throw new Error('TOKEN_MISMATCH');
      if (input.action === 'STAKE') {
        const amount = BigInt(input.amountAtomic!);
        const [balance, allowance] = await Promise.all([
          client.readContract({
            address: token,
            abi: erc20Abi,
            authorizationList: undefined,
            functionName: 'balanceOf',
            args: [wallet.address],
          }),
          client.readContract({
            address: token,
            abi: erc20Abi,
            authorizationList: undefined,
            functionName: 'allowance',
            args: [wallet.address, input.vaultAddress],
          }),
        ]);
        if (balance < amount) throw new Error('INSUFFICIENT_BALANCE');
        if (allowance < amount) {
          setStep('approving');
          await client.simulateContract({
            address: token,
            abi: erc20Abi,
            authorizationList: undefined,
            functionName: 'approve',
            args: [input.vaultAddress, amount],
            account: wallet.address,
          });
          const approval = await requestOperationWallet(
            wagmiConfig,
            wallet,
            beginWalletRequest,
            () =>
              sendTransaction({
                account: wallet.address,
                connector: wallet.connector,
                chainId,
                to: token,
                data: encodeFunctionData({
                  abi: erc20Abi,
                  functionName: 'approve',
                  args: [input.vaultAddress, amount],
                }),
              }),
            chainId,
          );
          const receipt = await client.waitForTransactionReceipt({ hash: approval });
          if (receipt.status !== 'success') throw new Error('APPROVAL_REVERTED');
        }
      }
      validateSupportPreparation(prepared, { ...input, postId, accountId });
      const data = supportCall(input.action, input, input.amountAtomic);
      // eth_call checks the current cooldown, balance and contract state before submission.
      await client.call({ account: wallet.address, to: input.vaultAddress, data });
      setStep('sending');
      const txHash = await requestOperationWallet(
        wagmiConfig,
        wallet,
        beginWalletRequest,
        () =>
          sendTransaction({
            account: wallet.address,
            connector: wallet.connector,
            chainId,
            to: input.vaultAddress,
            data,
          }),
        chainId,
      );
      const submitted = { prepared, txHash };
      // Persist before reporting. A lost HTTP/RPC response must never silently offer another stake.
      pendingRef.current = submitted;
      store(key, submitted);
      setPending(submitted);
      setStep('pending');
      const report = await reportSupport(postId, {
        prepareId: prepared.prepareId,
        accountId,
        txHash,
      });
      if (report.ok === false) throw new Error('REPORT_PENDING');
      return txHash;
    } catch (cause) {
      const next = cause instanceof Error ? cause : new Error('TRANSACTION_FAILED');
      setError(next);
      if (!pendingRef.current) setStep('idle');
      throw next;
    } finally {
      lock.current = false;
    }
  };
  return { execute, retryReport, complete, pending, error, step, busy: step !== 'idle' };
}
