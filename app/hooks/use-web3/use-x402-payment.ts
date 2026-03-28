import { x402Client } from '@x402/core/client';
import {
  decodePaymentRequiredHeader,
  encodePaymentSignatureHeader,
} from '@x402/core/http';
import type { PaymentRequirements } from '@x402/core/types';
import { ExactEvmScheme } from '@x402/evm/exact/client';
import { useEffect, useMemo, useState } from 'react';
import { createWalletClient, custom } from 'viem';
import {
  injected,
  useConnect,
  useConnection,
  useConnectors,
  useSwitchChain,
} from 'wagmi';
import { base } from 'wagmi/chains';

import { fetchJsonWithStatus, formatQuery } from '~/lib/utils';
import { checkConnectors } from '~/lib/web3/wagmi';

import { useToast } from '../use-toast';
import { makeX402EvmSigner } from './utils/x402';

type X402PaymentStatus = 'disconnected' | 'idle' | 'connecting' | 'signing' | 'settle';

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

  const client = useMemo(() => {
    if (!connection.address) return null;
    const selectPayment = (_version: number, requirements: PaymentRequirements[]) => {
      // TODO: Network 선택할 수 있도록
      const prefer =
        requirements.find((r) => r.network === `eip155:${base.id}`) ?? requirements[0];
      return prefer;
    };
    const walletClient = createWalletClient({
      chain: base,
      transport: custom((window as any)?.ethereum),
    });
    const evmSigner = makeX402EvmSigner(walletClient, connection.address);
    return new x402Client(selectPayment).register(
      'eip155:*',
      new ExactEvmScheme(evmSigner),
    );
  }, [connection.address]);

  const fetchProtectedPaywallContent = async ({
    socialId,
    key,
    signature,
  }: {
    socialId: string;
    key: string;
    signature?: string;
  }) => {
    try {
      setIsFetching(true);
      const query = formatQuery({ key });
      const res = await fetchJsonWithStatus(
        `/api/socials/${socialId}/paywalls?${query}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            ...(signature && { 'PAYMENT-SIGNATURE': signature }),
          },
        },
      );
      console.log('Payment Response:', res);
      return res;
    } catch (error) {
      console.error('Error fetching payment:', error);
    } finally {
      setIsFetching(false);
    }
  };

  const paymentPaywallContent = async ({
    socialId,
    key,
  }: {
    socialId: string;
    key: string;
  }) => {
    await ensureWalletConnected();

    const res = await fetchProtectedPaywallContent({ socialId, key });
    if (res.status === 402) {
      console.log('💳 Payment required! Processing...\n');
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
      console.log('📋 Payment requirements:');
      requirements.forEach((req, i) => {
        console.log(`   ${i + 1}. ${req.network} / ${req.scheme} - ${req.amount}`);
      });

      console.log('\n🔐 Creating payment...\n');
      let paymentHeader: string;
      try {
        await switchChainAsync({
          chainId: Number(requirements[0].network.split(':')[1]),
        });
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
          socialId,
          key,
          signature: paymentHeader,
        });
        console.log('Paid Response:', paidRes);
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
    return res.data;
  };

  return {
    status,
    isFetching,
    connectWallet,
    paymentPaywallContent,
    ensureWalletConnected,
  };
};
