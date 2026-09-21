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
import { useUiTranslation } from '~/lib/i18n';
import { checkConnectors } from '~/lib/web3/wagmi';

import { useToast } from '../use-toast';
import type { LinkedAccount, LinkWalletStep } from './types/link-wallet.types';
import { WalletLinkError } from './types/link-wallet.types';

export const useLinkWallet = () => {
  const ui = useUiTranslation();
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
        throw new WalletLinkError('NOT_CONNECTED', ui('wallet.installWallet'));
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
        throw new WalletLinkError('NOT_CONNECTED', ui('wallet.connectFailed'));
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
      throw new WalletLinkError('NOT_CONNECTED', ui('wallet.connectFailed'));
    }
  }, [
    connectAsync,
    connection.address,
    connection.chainId,
    connection.status,
    connectors,
    ui,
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
        challengeRes.data?.error?.message ??
          ui('wallet.weCouldnTCreateAVerificationChallenge_84683'),
      );
    }
    const typedData = challengeRes.data;
    const nonce = typedData.message.nonce;

    // ── ② 서명 — 연결 계정 일치 재확인 ─────────────────────────────
    if (typedData.message.wallet.toLowerCase() !== address.toLowerCase()) {
      throw new WalletLinkError(
        'ACCOUNT_MISMATCH',
        ui('wallet.yourConnectedWalletAccountHasChangedPleaseTryAgain_b7710'),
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
        throw new WalletLinkError('REJECTED', ui('wallet.signatureCancelled_d45e4'));
      }
      if (err instanceof Error && err.message.includes('User rejected the request.')) {
        throw new WalletLinkError('REJECTED', ui('wallet.signatureCancelled_d45e4'));
      }
      throw err;
    }

    // ── ③ 검증·등록 ───────────────────────────────────────────────
    setStep('verifying');
    const verifyRes = await accountsVerify({ nonce, signature });
    if (verifyRes.ok === false) {
      throw new WalletLinkError(
        'VERIFY_FAILED',
        verifyRes.data?.error?.message ?? ui('wallet.weCouldnTVerifyYourWallet_02623'),
      );
    }

    setStep('success');
    setLinkedAccount(verifyRes.data);
    revalidator.revalidate();
    return verifyRes.data;
  }, [connectWalletInternal, revalidator, signTypedDataAsync, ui]);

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
      loading: ui('wallet.legacyLinkingWallet'),
      success: () => ui('wallet.legacyWalletLinked'),
      error: (err: Error) => {
        console.error(err);
        if (
          (err instanceof WalletLinkError && err.code === 'REJECTED') ||
          err.message.includes('User rejected the request.')
        ) {
          return ui('wallet.legacyWalletLinkCancelled');
        }
        if (err instanceof WalletLinkError) {
          return err.message || ui('wallet.legacyWalletLinkFailed');
        }
        return ui('wallet.legacyWalletLinkFailed');
      },
    });
  }, [linkWalletInternal, toast, ui]);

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
