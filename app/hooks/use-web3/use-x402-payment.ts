import { x402Client } from '@x402/core/client';
import {
  decodePaymentRequiredHeader,
  encodePaymentSignatureHeader,
} from '@x402/core/http';
import type { PaymentRequirements } from '@x402/core/types';
import { ExactEvmScheme } from '@x402/evm/exact/client';
import { useMemo } from 'react';
import { createWalletClient, custom } from 'viem';
import { /* injected, useConnect,  */ useConnection } from 'wagmi';
import { baseSepolia } from 'wagmi/chains';

import { fetchJsonWithStatus, formatQuery } from '~/lib/utils';

import { makeX402EvmSigner } from './utils/x402';

export const useX402Payment = () => {
  // const connect = useConnect();
  // const { address, isConnected, isConnecting } = useConnection();
  const connection = useConnection();

  const client = useMemo(() => {
    if (!connection.address) return null;
    const selectPayment = (_version: number, requirements: PaymentRequirements[]) => {
      const prefer =
        requirements.find((r) => r.network === `eip155:${baseSepolia.id}`) ??
        requirements[0];
      return prefer;
    };
    const walletClient = createWalletClient({
      chain: baseSepolia,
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
    }
  };

  const paymentPaywallContent = async ({
    socialId,
    key,
  }: {
    socialId: string;
    key: string;
  }) => {
    // connect.mutate({ connector: injected() });
    // console.log('client', client);
    // console.log('address', address);
    // console.log('isConnected', isConnected);
    const res = await fetchProtectedPaywallContent({ socialId, key });
    if (res.status === 402) {
      console.log('💳 Payment required! Processing...\n');
      const paymentRequiredHeader = res.headers?.get('PAYMENT-REQUIRED');
      if (!paymentRequiredHeader) {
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
      const paymentPayload = await client.createPaymentPayload(paymentRequired);
      const paymentHeader = encodePaymentSignatureHeader(paymentPayload);
      console.log('paymentHeader', paymentHeader);

      console.log('🔄 Retrying with payment...\n');
      const paidRes = await fetchProtectedPaywallContent({
        socialId,
        key,
        signature: paymentHeader,
      });
      console.log('Paid Response:', paidRes);
      return paidRes.data;
    }
    return res.data;
  };

  return { paymentPaywallContent };
};
