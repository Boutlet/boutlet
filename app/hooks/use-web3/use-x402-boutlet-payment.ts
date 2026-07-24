import { x402Client } from '@x402/core/client';
import {
  decodePaymentRequiredHeader,
  encodePaymentSignatureHeader,
} from '@x402/core/http';
import type { PaymentRequirements } from '@x402/core/types';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createWalletClient, custom } from 'viem';
import {
  injected,
  useConnect,
  useConnection,
  useConnectors,
  useSwitchChain,
} from 'wagmi';

import type { HandledError } from '~/common/types/common.types';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { safeFetch } from '~/lib/fetch';
import { checkConnectors } from '~/lib/web3/wagmi';

import useRootLoaderData from '../use-root-loader-data';
import { useToast } from '../use-toast';
import type { ProtectedPaywallContentResponse } from './types/protected.types';
import type { X402PaymentStatus } from './types/x402.types';
import { BoutletExactEvmScheme } from './utils/boutlet-exact-evm-scheme';
import { buildX402EvmSigner } from './utils/build-x402-signer';
import { getChainByEip155 } from './utils/network-utils';

export const useX402BoutletPayment = () => {
  const { t } = useRootLoaderData();
  const connection = useConnection();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const connectors = useConnectors();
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

  // * EVM 지갑이 설치되어 있는지 여부
  const hasInjectedProvider = useMemo(() => {
    return typeof window !== 'undefined' && !!(window as any)?.ethereum;
  }, []);

  // * x402 클라이언트 생성 함수
  const createX402Client = useCallback(
    (network: string) => {
      if (!connection.address) {
        throw new Error('Wallet address is not connected');
      }
      if (!hasInjectedProvider) {
        throw new Error('Injected provider is not available');
      }
      const chain = getChainByEip155(network);
      const transport = custom((window as any).ethereum);
      const walletClient = createWalletClient({
        chain,
        transport,
      });
      const evmSigner = buildX402EvmSigner(walletClient, connection.address);
      return new x402Client().register(
        'eip155:*',
        new BoutletExactEvmScheme(evmSigner, chain, transport),
      );
    },
    [connection.address, hasInjectedProvider],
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
  const connectWalletInternal = useCallback(async (): Promise<boolean> => {
    try {
      const uninstalled = checkConnectors(connectors);
      if (uninstalled) {
        setStatus('disconnected');
        throw new Error(
          'No EVM wallet found. Please install an injected wallet like MetaMask.',
        );
      }
      if (
        (connection.status !== 'connected' && connection.status !== 'reconnecting') ||
        !connection.address
      ) {
        setStatus('connecting');
        await connectAsync({ connector: injected() });
        setStatus('idle');
        return true;
      }
      return true;
    } catch (error) {
      console.error(error);
      setStatus('disconnected');
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Failed to connect wallet');
    }
  }, [connectAsync, connection.address, connection.status, connectors]);

  // * 지갑 연결 함수 (toast 포함)
  const connectWallet = useCallback((): Promise<boolean> => {
    const task = connectWalletInternal();
    if (
      (connection.status !== 'connected' && connection.status !== 'reconnecting') ||
      !connection.address
    ) {
      return toast.promise(task, {
        loading: t.web3.connectingWallet,
        success: () => t.web3.walletConnected,
        error: (err: Error) => {
          console.error(err);
          if (err.message.includes('User rejected the request.')) {
            return t.web3.walletConnectionCancelled;
          }
          return t.web3.failedToConnectWallet;
        },
      });
    } else {
      return task;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectWalletInternal, connection, toast]);

  // * 지갑 연결 보장 함수 (toast 포함하지 않음)
  const ensureWalletConnected = useCallback(async () => {
    await connectWalletInternal();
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
      await ensureWalletConnected();
      // 결제 전 컨텐츠 요청
      const res = await fetchProtectedPaywallContent({ postId, key });

      // x402 결제 필요한 경우
      if (res.ok === false && res.status === 402) {
        setStatus('signing');

        // PAYMENT-REQUIRED 헤더에서 결제 요구사항 디코딩
        const paymentRequiredHeader = res.headers?.get('PAYMENT-REQUIRED');
        if (!paymentRequiredHeader) {
          setStatus('idle');
          throw new Error('Missing PAYMENT-REQUIRED header');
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
          throw new Error(
            'No matching payment requirement found for the selected option',
          );
        }

        // 결제 서명 생성
        let paymentHeader: string;
        try {
          await switchChainAsync({
            chainId: Number(matchedRequirement.network.split(':')[1]),
          });
          const client = createX402Client(matchedRequirement.network);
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
          throw new Error('Failed to create payment signature');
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
      createX402Client,
      ensureWalletConnected,
      fetchProtectedPaywallContent,
      switchChainAsync,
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
        loading: t.web3.processingPayment,
        success: () => t.web3.paymentSuccessful,
        error: (err: Error) => {
          console.error(err);
          if (err.message.includes('User rejected the request.')) {
            return t.web3.paymentCancelled;
          }
          return t.web3.paymentFailed;
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paymentPaywallContentInternal, toast],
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
