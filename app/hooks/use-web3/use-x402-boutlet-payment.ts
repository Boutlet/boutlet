import { x402Client } from '@x402/core/client';
import {
  decodePaymentRequiredHeader,
  encodePaymentSignatureHeader,
} from '@x402/core/http';
import type { PaymentRequirements } from '@x402/core/types';
import { useCallback, useEffect, useState } from 'react';
import { http } from 'viem';
import { useConnection, useSwitchChain } from 'wagmi';

import type { HandledError } from '~/common/types/common.types';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { safeFetch } from '~/lib/fetch';
import { useUiTranslation } from '~/lib/i18n';
import { wagmiConfig } from '~/lib/web3/wagmi';

import { useToast } from '../use-toast';
import type { ProtectedPaywallContentResponse } from './types/protected.types';
import type { X402PaymentStatus } from './types/x402.types';
import { useExternalWallet } from './use-external-wallet';
import { BoutletExactEvmScheme } from './utils/boutlet-exact-evm-scheme';
import { buildX402EvmSigner } from './utils/build-x402-signer';
import { getChainByEip155 } from './utils/network-utils';
import {
  assertOperationWallet,
  getOperationWalletClient,
  type OperationWallet,
  requestOperationWallet,
} from './utils/wallet-operation';

export const useX402BoutletPayment = () => {
  const ui = useUiTranslation();
  const connection = useConnection();
  const { ensureConnection, beginWalletRequest } = useExternalWallet();
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const toast = useToast();

  // 상태 관리
  const [status, setStatus] = useState<X402PaymentStatus>('idle');
  const [isFetching, setIsFetching] = useState(false);

  // 미연결 상태에서 지갑이 연결 된 경우 상태를 idle로 변경
  useEffect(() => {
    if (
      status === 'disconnected' &&
      (connection.status === 'connected' || connection.status === 'reconnecting') &&
      connection.address
    ) {
      setStatus('idle');
    }
  }, [status, connection.status, connection.address]);

  // WalletConnect and injected wallets both sign through the selected connector.
  const createX402Client = useCallback(
    async (network: string, wallet: OperationWallet) => {
      const chain = getChainByEip155(network);
      const walletClient = await getOperationWalletClient(wagmiConfig, wallet, chain.id);
      const evmSigner = buildX402EvmSigner(walletClient, wallet.address, {
        assertCurrent: () => assertOperationWallet(wagmiConfig, wallet, chain.id),
        request: (request) =>
          requestOperationWallet(
            wagmiConfig,
            wallet,
            beginWalletRequest,
            request,
            chain.id,
          ),
      });
      return new x402Client().register(
        'eip155:*',
        new BoutletExactEvmScheme(evmSigner, chain, http()),
      );
    },
    [beginWalletRequest],
  );

  // * Paywall 컨텐츠 fetch 함수
  const fetchProtectedPaywallContent = useCallback(
    ({ postId, key, signature }: { postId: string; key: string; signature?: string }) => {
      setIsFetching(true);
      return safeFetch<ProtectedPaywallContentResponse, HandledError>(
        `/api/posts/${postId}/paywalls/${key}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            ...(signature && { 'PAYMENT-SIGNATURE': signature }),
          },
        },
      )
        .then((res) => res)
        .finally(() => {
          setIsFetching(false);
        });
    },
    [],
  );

  // 내부 지갑 연결 함수 (중복 toast 방지 위해 외부 함수와 분리)
  const connectWalletInternal = useCallback(async (): Promise<OperationWallet> => {
    try {
      setStatus('connecting');
      const wallet = await ensureConnection();
      setStatus('idle');
      return wallet;
    } catch (error) {
      setStatus('disconnected');
      if (error instanceof Error) throw error;
      throw new Error(ui('wallet.connectFailed'));
    }
  }, [ensureConnection, ui]);

  // * 지갑 연결 함수 (toast 포함)
  const connectWallet = useCallback((): Promise<boolean> => {
    const task = connectWalletInternal().then(() => true);
    if (
      (connection.status !== 'connected' && connection.status !== 'reconnecting') ||
      !connection.address
    ) {
      return toast.promise(task, {
        loading: ui('wallet.legacyConnectingWallet'),
        success: () => ui('wallet.legacyWalletConnected'),
        error: (err: Error) => {
          console.error(err);
          if (err.message.includes('User rejected the request.')) {
            return ui('wallet.legacyWalletConnectionCancelled');
          }
          return ui('wallet.legacyFailedToConnectWallet');
        },
      });
    } else {
      return task;
    }
  }, [connectWalletInternal, connection, toast, ui]);

  // * 지갑 연결 보장 함수 (toast 포함하지 않음)
  const ensureWalletConnected = useCallback(async () => {
    return connectWalletInternal();
  }, [connectWalletInternal]);

  // 내부 결제 함수
  const paymentPaywallContentInternal = useCallback(
    async ({
      postId,
      key,
      option,
    }: {
      postId: string;
      key: string;
      option: LockedPaywallOption;
    }): Promise<ProtectedPaywallContentResponse> => {
      const wallet = await ensureWalletConnected();
      // 결제 전 컨텐츠 요청
      const res = await fetchProtectedPaywallContent({ postId, key });

      // x402 결제 필요한 경우
      if (res.ok === false && res.status === 402) {
        setStatus('signing');

        // PAYMENT-REQUIRED 헤더에서 결제 요구사항 디코딩
        const paymentRequiredHeader = res.headers?.get('PAYMENT-REQUIRED');
        if (!paymentRequiredHeader) {
          setStatus('idle');
          throw new Error(ui('wallet.paymentDetailsUnavailable'));
        }
        const paymentRequired = decodePaymentRequiredHeader(paymentRequiredHeader);
        const requirements: PaymentRequirements[] = Array.isArray(paymentRequired.accepts)
          ? paymentRequired.accepts
          : [paymentRequired.accepts];

        // 결제 요구사항 중 선택한 옵션과 일치하는 항목 찾기
        const matchedRequirement =
          option.tokenAddress &&
          requirements.find(
            (req) =>
              req.scheme === 'boutlet-exact' &&
              req.network === option.caip &&
              req.asset.toLowerCase() === option.tokenAddress?.toLowerCase(),
          );
        if (!matchedRequirement) {
          setStatus('idle');
          throw new Error(ui('wallet.paymentOptionUnavailable'));
        }

        // 결제 서명 생성
        let paymentHeader: string;
        try {
          const chain = getChainByEip155(matchedRequirement.network);
          assertOperationWallet(wagmiConfig, wallet);
          if ((await wallet.connector.getChainId()) !== chain.id) {
            await requestOperationWallet(wagmiConfig, wallet, beginWalletRequest, () =>
              switchChainAsync({
                chainId: chain.id,
                connector: wallet.connector,
              }),
            );
          }
          const client = await createX402Client(matchedRequirement.network, wallet);
          const paymentPayload = await client.createPaymentPayload({
            ...paymentRequired,
            accepts: [matchedRequirement],
          });
          paymentHeader = encodePaymentSignatureHeader(paymentPayload);
        } catch (error) {
          setStatus('idle');
          if (error instanceof Error) {
            throw error;
          }
          throw new Error(ui('wallet.signatureFailed'));
        }

        // 결제 서명 후 컨텐츠 재요청
        setStatus('settle');
        try {
          const paidRes = await fetchProtectedPaywallContent({
            postId,
            key,
            signature: paymentHeader,
          });
          if (paidRes.ok === false) {
            throw new Error(`Payment failed with status ${paidRes.status}`);
          }
          return paidRes.data;
        } finally {
          setStatus('idle');
        }
      }

      // x402 결제 불필요한 경우 바로 컨텐츠 반환
      setStatus('idle');
      return res.data as ProtectedPaywallContentResponse;
    },
    [
      beginWalletRequest,
      createX402Client,
      ensureWalletConnected,
      fetchProtectedPaywallContent,
      switchChainAsync,
      ui,
    ],
  );

  // * 결제 진행 함수 (toast 포함)
  const paymentPaywallContent = useCallback(
    ({
      postId,
      key,
      option,
    }: {
      postId: string;
      key: string;
      option: LockedPaywallOption;
    }): Promise<ProtectedPaywallContentResponse> => {
      const task = paymentPaywallContentInternal({ postId, key, option });
      return toast.promise(task, {
        loading: ui('wallet.legacyProcessingPayment'),
        success: () => ui('wallet.legacyPaymentSuccessful'),
        error: (err: Error) => {
          console.error(err);
          if (err.message.includes('User rejected the request.')) {
            return ui('wallet.legacyPaymentCancelled');
          }
          return ui('wallet.legacyPaymentFailed');
        },
      });
    },

    [paymentPaywallContentInternal, toast, ui],
  );

  return {
    status,
    isFetching,
    connectWallet,
    ensureWalletConnected,
    fetchProtectedPaywallContent,
    paymentPaywallContent,
  };
};
