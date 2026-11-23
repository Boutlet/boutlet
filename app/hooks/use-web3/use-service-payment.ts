import { useEffect, useRef, useState } from 'react';
import { createPublicClient, http, parseAbi } from 'viem';
import { useSwitchChain } from 'wagmi';

import { serviceRequest } from '~/lib/paid-services/client';
import {
  type ServiceChallenge,
  validatedServiceAuthorization,
} from '~/lib/paid-services/payment';
import type { OrderDto } from '~/lib/paid-services/types';
import { wagmiConfig } from '~/lib/web3/wagmi';

import { useExternalWallet } from './use-external-wallet';
import { getChainByEip155 } from './utils/network-utils';
import {
  assertOperationWallet,
  getOperationWalletClient,
  requestOperationWallet,
} from './utils/wallet-operation';
const abi = parseAbi([
  'struct DepositTerms { bytes32 orderId; bytes32 sliceId; bytes32 termsHash; bytes32 anchorPostId; address payer; address seller; address treasury; uint256 amount; uint32 refundWindowSeconds; }',
  'function depositNonce(DepositTerms terms,uint256 validAfter,uint256 validBefore) view returns (bytes32)',
]);
export function useServicePayment() {
  const { ensureConnection, beginWalletRequest } = useExternalWallet();
  const { mutateAsync: switchChain } = useSwitchChain();
  const [status, setStatus] = useState<'idle' | 'signing' | 'pending'>('idle');
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  function assertActive() {
    if (!active.current) throw new Error('PAYMENT_CANCELLED');
  }
  async function pay(order: OrderDto): Promise<OrderDto> {
    if (lock.current) throw new Error('PAYMENT_PENDING');
    lock.current = true;
    setStatus('signing');
    try {
      const wallet = await ensureConnection();
      assertActive();
      await switchChain({ chainId: order.chainId });
      assertActive();
      assertOperationWallet(wagmiConfig, wallet, order.chainId);
      const response = await serviceRequest<
        ServiceChallenge | { state: string; order: OrderDto }
      >(`service-orders/${order.id}/payment`, { body: { payerAddress: wallet.address } });
      if ('order' in response) {
        setStatus(response.order.entitlementId ? 'idle' : 'pending');
        return response.order;
      }
      const typedData = validatedServiceAuthorization(order, wallet.address, response);
      const publicClient = createPublicClient({
        chain: getChainByEip155(`eip155:${order.chainId}`),
        transport: http(),
      });
      const expected = await publicClient.readContract({
        authorizationList: undefined,
        address: typedData.message.to,
        abi,
        functionName: 'depositNonce',
        args: [
          { ...response.terms, amount: BigInt(response.terms.amount) },
          typedData.message.validAfter,
          typedData.message.validBefore,
        ],
      });
      if (expected.toLowerCase() !== typedData.message.nonce.toLowerCase())
        throw new Error('INVALID_SERVICE_NONCE');
      const client = await getOperationWalletClient(wagmiConfig, wallet, order.chainId);
      const signature = await requestOperationWallet(
        wagmiConfig,
        wallet,
        beginWalletRequest,
        () => {
          assertActive();
          return client.signTypedData({ ...typedData, account: wallet.address });
        },
        order.chainId,
      );
      assertOperationWallet(wagmiConfig, wallet, order.chainId);
      validatedServiceAuthorization(order, wallet.address, response);
      assertActive();
      setStatus('pending');
      const result = await serviceRequest<{ state: string; order: OrderDto }>(
        `service-orders/${order.id}/payment`,
        { body: { payerAddress: wallet.address, signature } },
      );
      if (result.state === 'REVERTED') throw new Error('PAYMENT_REVERTED');
      return result.order;
    } catch (error) {
      setStatus('idle');
      throw error;
    } finally {
      lock.current = false;
    }
  }
  return { pay, status };
}
