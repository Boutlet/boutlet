import { useEffect, useRef, useState } from 'react';
import { createPublicClient, http, parseAbi } from 'viem';
import { useSwitchChain } from 'wagmi';
import { getConnection } from 'wagmi/actions';

import { serviceRequest } from '~/lib/paid-services/client';
import {
  type ServiceAuthorizationOrder,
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
  type OperationWallet,
  requestOperationWallet,
} from './utils/wallet-operation';
const abi = parseAbi([
  'struct DepositTerms { bytes32 orderId; bytes32 sliceId; bytes32 termsHash; bytes32 anchorPostId; address payer; address seller; address treasury; uint256 amount; uint32 refundWindowSeconds; }',
  'function depositNonce(DepositTerms terms,uint256 validAfter,uint256 validBefore) view returns (bytes32)',
]);
export function useServiceSigner() {
  const { ensureConnection, beginWalletRequest } = useExternalWallet();
  const { mutateAsync: switchChain } = useSwitchChain();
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
  async function ensureChain(wallet: OperationWallet, chainId: number) {
    assertActive();
    assertOperationWallet(wagmiConfig, wallet);
    if (getConnection(wagmiConfig).chainId !== chainId) await switchChain({ chainId });
    assertActive();
    assertOperationWallet(wagmiConfig, wallet, chainId);
  }
  async function sign(
    wallet: OperationWallet,
    order: ServiceAuthorizationOrder,
    response: ServiceChallenge,
  ) {
    await ensureChain(wallet, order.chainId);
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
    return signature;
  }
  return { ensureConnection, ensureChain, sign, assertActive };
}
export function useServicePayment() {
  const { ensureConnection, ensureChain, sign } = useServiceSigner();
  const [status, setStatus] = useState<'idle' | 'signing' | 'pending'>('idle');
  const lock = useRef(false);
  async function pay(order: OrderDto): Promise<OrderDto> {
    if (lock.current) throw new Error('PAYMENT_PENDING');
    lock.current = true;
    setStatus('signing');
    try {
      const wallet = await ensureConnection();
      await ensureChain(wallet, order.chainId);
      const response = await serviceRequest<
        ServiceChallenge | { state: string; order: OrderDto }
      >(`service-orders/${order.id}/payment`, { body: { payerAddress: wallet.address } });
      if ('order' in response) {
        setStatus(response.order.entitlementId ? 'idle' : 'pending');
        return response.order;
      }
      const signature = await sign(wallet, order, response);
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
