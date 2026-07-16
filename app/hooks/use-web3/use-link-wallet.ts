import { useCallback, useEffect, useState } from 'react';
import { useRevalidator } from 'react-router';
import type { Address, Hex } from 'viem';
import { UserRejectedRequestError } from 'viem';
import {
  injected,
  useConnect,
  useConnection,
  useConnectors,
  useSignTypedData,
} from 'wagmi';

import { accountsChallenge, accountsVerify } from '~/lib/api/accounts/accounts.api';
import { checkConnectors } from '~/lib/web3/wagmi';

import useRootLoaderData from '../use-root-loader-data';
import { useToast } from '../use-toast';
import type { LinkedAccount, LinkWalletStep } from './types/link-wallet.types';
import { WalletLinkError } from './types/link-wallet.types';

export const useLinkWallet = () => {
  const { t } = useRootLoaderData();
  const connection = useConnection();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: signTypedDataAsync } = useSignTypedData();
  const connectors = useConnectors();
  const toast = useToast();
  const revalidator = useRevalidator();

  const [step, setStep] = useState<LinkWalletStep>('idle');
  const [linkedAccount, setLinkedAccount] = useState<LinkedAccount | null>(null);
  const [error, setError] = useState<WalletLinkError | null>(null);
  const [isPending, setIsPending] = useState(false);

  // 미연결 상태에서 지갑이 연결되면 idle로 복귀
  useEffect(() => {
    if (
      step === 'disconnected' &&
      (connection.status === 'connected' || connection.status === 'reconnecting') &&
      connection.address
    ) {
      setStep('idle');
    }
  }, [step, connection.status, connection.address]);

  const connectWalletInternal = useCallback(async (): Promise<{
    address: Address;
    chainId: number;
  }> => {
    try {
      const uninstalled = checkConnectors(connectors);
      if (uninstalled) {
        setStep('disconnected');
        throw new WalletLinkError(
          'NOT_CONNECTED',
          'No EVM wallet found. Please install an injected wallet like MetaMask.',
        );
      }

      if (
        (connection.status === 'connected' || connection.status === 'reconnecting') &&
        connection.address &&
        connection.chainId
      ) {
        return { address: connection.address, chainId: connection.chainId };
      }

      setStep('connecting');
      const result = await connectAsync({ connector: injected() });
      const address = result.accounts[0];
      if (!address) {
        throw new WalletLinkError('NOT_CONNECTED', 'Failed to connect wallet');
      }
      setStep('idle');
      return { address, chainId: result.chainId };
    } catch (err) {
      console.error(err);
      setStep('disconnected');
      if (err instanceof WalletLinkError) {
        throw err;
      }
      if (err instanceof Error) {
        throw err;
      }
      throw new WalletLinkError('NOT_CONNECTED', 'Failed to connect wallet');
    }
  }, [
    connectAsync,
    connection.address,
    connection.chainId,
    connection.status,
    connectors,
  ]);

  const linkWalletInternal = useCallback(async (): Promise<LinkedAccount> => {
    setError(null);
    setLinkedAccount(null);

    const { address, chainId } = await connectWalletInternal();

    // ── ① 챌린지 발급 ─────────────────────────────────────────────
    setStep('challenging');
    const caip = `eip155:${chainId}`;
    const challengeRes = await accountsChallenge({
      address: address.toLowerCase(),
      caip,
    });
    if (challengeRes.ok === false) {
      throw new WalletLinkError(
        'CHALLENGE_FAILED',
        challengeRes.data?.error?.message ?? '챌린지 발급에 실패했습니다',
      );
    }
    const typedData = challengeRes.data;
    const nonce = typedData.message.nonce;

    // ── ② 서명 — 연결 계정 일치 재확인 ─────────────────────────────
    if (typedData.message.wallet.toLowerCase() !== address.toLowerCase()) {
      throw new WalletLinkError(
        'ACCOUNT_MISMATCH',
        '연결된 지갑 계정이 변경되었습니다. 다시 시도해주세요',
      );
    }

    setStep('signing');
    let signature: Hex;
    try {
      signature = await signTypedDataAsync({
        account: address,
        domain: typedData.domain,
        types: typedData.types,
        primaryType: typedData.primaryType,
        message: typedData.message,
      });
    } catch (err) {
      if (err instanceof UserRejectedRequestError) {
        throw new WalletLinkError('REJECTED', '서명이 취소되었습니다');
      }
      if (err instanceof Error && err.message.includes('User rejected the request.')) {
        throw new WalletLinkError('REJECTED', '서명이 취소되었습니다');
      }
      throw err;
    }

    // ── ③ 검증·등록 ───────────────────────────────────────────────
    setStep('verifying');
    const verifyRes = await accountsVerify({ nonce, signature });
    if (verifyRes.ok === false) {
      throw new WalletLinkError(
        'VERIFY_FAILED',
        verifyRes.data?.error?.message ?? '지갑 검증에 실패했습니다',
      );
    }

    setStep('success');
    setLinkedAccount(verifyRes.data);
    revalidator.revalidate();
    return verifyRes.data;
  }, [connectWalletInternal, revalidator, signTypedDataAsync]);

  const linkWallet = useCallback((): Promise<LinkedAccount> => {
    setIsPending(true);
    const task = linkWalletInternal()
      .catch((err) => {
        setStep('idle');
        if (err instanceof WalletLinkError) {
          setError(err);
        }
        throw err;
      })
      .finally(() => {
        setIsPending(false);
      });

    return toast.promise(task, {
      loading: t.web3.linkingWallet,
      success: () => t.web3.walletLinked,
      error: (err: Error) => {
        console.error(err);
        if (
          (err instanceof WalletLinkError && err.code === 'REJECTED') ||
          err.message.includes('User rejected the request.')
        ) {
          return t.web3.walletLinkCancelled;
        }
        if (err instanceof WalletLinkError) {
          return err.message || t.web3.walletLinkFailed;
        }
        return t.web3.walletLinkFailed;
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkWalletInternal, toast]);

  const reset = useCallback(() => {
    setStep('idle');
    setLinkedAccount(null);
    setError(null);
    setIsPending(false);
  }, []);

  return {
    linkWallet,
    step,
    linkedAccount,
    error,
    isPending,
    reset,
  };
};
