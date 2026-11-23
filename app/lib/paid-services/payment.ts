import { type Address, type Hex, isAddress, keccak256, toHex } from 'viem';
import { giwaSepolia } from 'viem/chains';

import type { OrderDto } from './types';
const BOUT = '0x2a652b7c40d6e694b14c2c32f907fb1270fe2bb6';
export const serviceAuthorizationTypes = {
  ReceiveWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
  ],
} as const;
export type ServiceChallenge = {
  state: 'SIGNATURE_REQUIRED';
  orderId: string;
  attemptId: string;
  terms: {
    orderId: Hex;
    sliceId: Hex;
    termsHash: Hex;
    anchorPostId: Hex;
    payer: Address;
    seller: Address;
    treasury: Address;
    amount: string;
    refundWindowSeconds: number;
  };
  authorization: { validAfter: string; validBefore: string; nonce: Hex };
  typedData: {
    domain: {
      name: string;
      version: string;
      chainId: number;
      verifyingContract: Address;
    };
    primaryType: string;
    types: unknown;
    message: {
      from: Address;
      to: Address;
      value: string;
      validAfter: string;
      validBefore: string;
      nonce: Hex;
    };
  };
  expiresAt: string;
};
/** Build the fixed authorization locally; never sign arbitrary seller-provided types. */
export type ServiceAuthorizationOrder = Pick<
  OrderDto,
  | 'id'
  | 'chainId'
  | 'tokenAddress'
  | 'escrowAddress'
  | 'priceAtomic'
  | 'refundWindowSeconds'
  | 'tokenName'
  | 'tokenVersion'
  | 'tokenSymbol'
>;

export function validatedServiceAuthorization(
  order: ServiceAuthorizationOrder,
  wallet: Address,
  challenge: ServiceChallenge,
  now = Date.now(),
) {
  const invalid = () => {
    throw new Error('INVALID_SERVICE_AUTHORIZATION');
  };
  if (
    challenge.state !== 'SIGNATURE_REQUIRED' ||
    challenge.orderId !== order.id ||
    !challenge.typedData ||
    !challenge.authorization ||
    !challenge.terms
  )
    invalid();
  const isBout = order.tokenAddress.toLowerCase() === BOUT;
  const identifiesBout =
    isBout ||
    order.tokenSymbol?.toUpperCase() === 'BOUT' ||
    order.tokenName?.toUpperCase() === 'BOUT';
  const tokenName = order.tokenName ?? (isBout ? 'BOUT' : undefined);
  const tokenVersion = order.tokenVersion ?? (isBout ? '1' : undefined);
  const { domain, message } = challenge.typedData;
  if (
    order.chainId !== giwaSepolia.id ||
    !isAddress(order.tokenAddress, { strict: false }) ||
    !isAddress(order.escrowAddress, { strict: false }) ||
    !tokenName ||
    !tokenVersion ||
    (identifiesBout && (!isBout || tokenName !== 'BOUT' || tokenVersion !== '1')) ||
    domain.name !== tokenName ||
    domain.version !== tokenVersion ||
    domain.chainId !== order.chainId ||
    domain.verifyingContract.toLowerCase() !== order.tokenAddress.toLowerCase()
  )
    invalid();
  const types = challenge.typedData.types as typeof serviceAuthorizationTypes;
  const fields = types?.ReceiveWithAuthorization;
  if (
    challenge.typedData.primaryType !== 'ReceiveWithAuthorization' ||
    !Array.isArray(fields) ||
    Object.keys(types).length !== 1 ||
    fields.length !== serviceAuthorizationTypes.ReceiveWithAuthorization.length ||
    !fields.every(
      (field, i) =>
        field?.name === serviceAuthorizationTypes.ReceiveWithAuthorization[i].name &&
        field.type === serviceAuthorizationTypes.ReceiveWithAuthorization[i].type,
    )
  )
    invalid();
  if (
    message.from.toLowerCase() !== wallet.toLowerCase() ||
    message.to.toLowerCase() !== order.escrowAddress.toLowerCase() ||
    message.value !== order.priceAtomic ||
    challenge.terms.amount !== order.priceAtomic ||
    challenge.terms.payer.toLowerCase() !== wallet.toLowerCase() ||
    challenge.terms.refundWindowSeconds !== order.refundWindowSeconds
  )
    invalid();
  if (
    challenge.terms.orderId.toLowerCase() !==
    keccak256(toHex(`boutlet:paid-service:order:${order.id}`))
  )
    invalid();
  for (const key of ['validAfter', 'validBefore', 'nonce'] as const)
    if (message[key] !== challenge.authorization[key]) invalid();
  if (
    !/^0x[0-9a-fA-F]{64}$/.test(message.nonce) ||
    !/^\d{1,13}$/.test(message.validBefore) ||
    !/^\d{1,13}$/.test(message.validAfter) ||
    !/^\d{1,78}$/.test(message.value)
  )
    invalid();
  const before = BigInt(message.validBefore),
    after = BigInt(message.validAfter),
    seconds = BigInt(Math.floor(now / 1000));
  if (
    before <= seconds ||
    after > seconds ||
    before - after > 300n ||
    Date.parse(challenge.expiresAt) !== Number(before) * 1000
  )
    invalid();
  return {
    domain: {
      name: tokenName,
      version: tokenVersion,
      chainId: order.chainId,
      verifyingContract: order.tokenAddress as Address,
    },
    types: serviceAuthorizationTypes,
    primaryType: 'ReceiveWithAuthorization' as const,
    message: {
      from: wallet,
      to: order.escrowAddress as Address,
      value: BigInt(message.value),
      validAfter: after,
      validBefore: before,
      nonce: message.nonce,
    },
  };
}
