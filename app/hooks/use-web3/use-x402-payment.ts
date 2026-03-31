import { x402Client } from '@x402/core/client';
import {
  decodePaymentRequiredHeader,
  encodePaymentSignatureHeader,
} from '@x402/core/http';
import type { PaymentRequirements } from '@x402/core/types';
import { ExactEvmScheme } from '@x402/evm/exact/client';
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

import { useToast } from '../use-toast';
import type { ProtectedPaywallContentResponse } from './types/protected.types';
import type { X402PaymentStatus } from './types/x402.types';
import { buildX402EvmSigner } from './utils/build-x402-signer';
import { getChainByEip155 } from './utils/network-utils';

export const useX402Payment = () => {
  const connection = useConnection();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const connectors = useConnectors();
  const toast = useToast();
  const [status, setStatus] = useState<X402PaymentStatus>('idle');
  const [isFetching, setIsFetching] = useState(false);

  // * 지갑 연결
  const connectWallet: () => Promise<boolean> = async () => {
    try {
      const uninstalled = checkConnectors(connectors);
      if (uninstalled) {
        setStatus('disconnected');
        return false;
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
    } catch (error) {
      console.error(error);
      setStatus('disconnected');
      return false;
    }
    return true;
  };

  // * 지갑 연결 보장
  const ensureWalletConnected = async () => {
    const isConnected = await connectWallet();
    if (!isConnected) {
      toast.add({
        title: 'No EVM wallet found',
        description: 'Please install an injected EVM wallet like MetaMask to proceed.',
        type: 'error',
      });
      throw new Error('No EVM wallet found');
    }
  };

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

  // * x402 클라이언트 생성 함수 (eip155 네트워크에 따라 생성)
  const createX402Client = useCallback(
    (network: string) => {
      if (!connection.address) {
        throw new Error('Wallet address is not connected');
      }
      if (!hasInjectedProvider) {
        throw new Error('Injected provider is not available');
      }
      const chain = getChainByEip155(network);
      const walletClient = createWalletClient({
        chain,
        transport: custom((window as any).ethereum),
      });
      const evmSigner = buildX402EvmSigner(walletClient, connection.address);
      return new x402Client().register('eip155:*', new ExactEvmScheme(evmSigner));
    },
    [connection.address, hasInjectedProvider],
  );

  const fetchProtectedPaywallContent = ({
    postId,
    key,
    signature,
  }: {
    postId: string;
    key: string;
    signature?: string;
  }) => {
    setIsFetching(true);
    return safeFetch<ProtectedPaywallContentResponse, HandledError>(
      `/post/${postId}/paywalls/${key}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(signature && { 'PAYMENT-SIGNATURE': signature }),
        },
      },
    )
      .then((res) => res)
      .catch((error) => {
        throw error;
      })
      .finally(() => setIsFetching(false));
  };

  const paymentPaywallContent = async ({
    postId,
    key,
    option,
  }: {
    postId: string;
    key: string;
    option: LockedPaywallOption;
  }): Promise<ProtectedPaywallContentResponse> => {
    await ensureWalletConnected();
    const res = await fetchProtectedPaywallContent({ postId, key });

    // x402 결제 필요한 경우
    if (res.ok === false && res.status === 402) {
      console.log('💳 Payment required! Processing...');
      setStatus('signing');
      const paymentRequiredHeader = res.headers?.get('PAYMENT-REQUIRED');
      if (!paymentRequiredHeader) {
        setStatus('idle');
        throw new Error('Missing PAYMENT-REQUIRED header');
      }

      const paymentRequired = decodePaymentRequiredHeader(paymentRequiredHeader);
      const requirements: PaymentRequirements[] = Array.isArray(paymentRequired.accepts)
        ? paymentRequired.accepts
        : [paymentRequired.accepts];
      console.log('📋 Payment requirements:', requirements);

      const matchedRequirement = requirements.find(
        (req) =>
          req.network === option.caip &&
          req.asset.toLocaleLowerCase() === option.tokenAddress.toLocaleLowerCase(),
      );
      console.log('🔍 Matched requirement:', matchedRequirement);

      console.log('🔐 Creating payment...');
      let paymentHeader: string;
      try {
        await switchChainAsync({
          chainId: Number(matchedRequirement.network.split(':')[1]),
        });
        const client = createX402Client(matchedRequirement.network);
        const paymentPayload = await client.createPaymentPayload(paymentRequired);
        paymentHeader = encodePaymentSignatureHeader(paymentPayload);
      } catch (error) {
        setStatus('idle');
        toast.add({
          title: 'Payment Failed',
          description: 'Failed to create payment signature.',
          type: 'error',
        });
        throw error;
      }
      console.log('paymentHeader', paymentHeader);

      console.log('🔄 Retrying with payment...\n');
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
        console.log('Paid Response:', paidRes.data);
        return paidRes.data;
      } catch (error) {
        console.error('Error settling payment:', error);
        toast.add({
          title: 'Payment Failed',
          description: 'Failed to settle payment with the provided signature.',
          type: 'error',
        });
        throw error;
      } finally {
        setStatus('idle');
      }
    }

    // x402 결제 불필요한 경우 응답 데이터 반환
    return res.data as ProtectedPaywallContentResponse;
  };

  return {
    status,
    isFetching,
    connectWallet,
    ensureWalletConnected,
    fetchProtectedPaywallContent,
    paymentPaywallContent,
  };
};
