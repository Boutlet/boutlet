import {
  encodeFunctionData,
  isAddressEqual,
  keccak256,
  parseAbi,
  parseUnits,
  toBytes,
} from 'viem';

import type {
  SupportAction,
  SupportContext,
  SupportPreparation,
} from '~/lib/api/curation/unified-curation.api';

export const SUPPORT_ABI = parseAbi([
  'function stake(bytes32 postKey,uint256 amount)',
  'function requestExit(bytes32 postKey,uint256 amount)',
  'function cancelExit(bytes32 postKey)',
  'function finalizeExit(bytes32 postKey)',
  'function positions(bytes32 postKey,address curator) view returns (uint256 principal,uint256 exitPending,uint256 exitAvailableAt)',
  'function token() view returns (address)',
]);
export function parseSupportAmount(value: string, decimals: number): string {
  const clean = value.trim();
  if (
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > 36 ||
    !/^\d+(\.\d+)?$/.test(clean) ||
    (clean.split('.')[1]?.length ?? 0) > decimals
  )
    throw new Error('INVALID_AMOUNT');
  const amount = parseUnits(clean, decimals);
  if (amount <= 0n || amount >= 2n ** 256n) throw new Error('INVALID_AMOUNT');
  return amount.toString();
}
export function supportCall(
  action: SupportAction,
  context: SupportContext,
  amount?: string | null,
) {
  if (action === 'STAKE' || action === 'REQUEST_EXIT') {
    if (
      !amount ||
      !/^\d+$/.test(amount) ||
      BigInt(amount) <= 0n ||
      BigInt(amount) >= 2n ** 256n
    )
      throw new Error('INVALID_AMOUNT');
    return encodeFunctionData({
      abi: SUPPORT_ABI,
      functionName: action === 'STAKE' ? 'stake' : 'requestExit',
      args: [context.postKey, BigInt(amount)],
    });
  }
  if (action !== 'CANCEL_EXIT' && action !== 'FINALIZE_EXIT')
    throw new Error('INVALID_ACTION');
  return encodeFunctionData({
    abi: SUPPORT_ABI,
    functionName: action === 'CANCEL_EXIT' ? 'cancelExit' : 'finalizeExit',
    args: [context.postKey],
  });
}
/** The server prepares an intent, never arbitrary calldata that the wallet blindly signs. */
export function validateSupportPreparation(
  prepared: SupportPreparation,
  expected: SupportContext & {
    postId: string;
    accountId: string;
    address: `0x${string}`;
    action: SupportAction;
    amountAtomic?: string;
  },
  now = Date.now(),
) {
  if (
    prepared.chainId !== expected.chainId ||
    (expected.poolId && prepared.poolId !== expected.poolId) ||
    !isAddressEqual(prepared.vaultAddress, expected.vaultAddress) ||
    !isAddressEqual(prepared.asset.address, expected.asset.address) ||
    prepared.asset.decimals !== expected.asset.decimals ||
    prepared.account.id !== expected.accountId ||
    !isAddressEqual(prepared.account.address, expected.address) ||
    prepared.postKey.toLowerCase() !==
      keccak256(toBytes(expected.postId)).toLowerCase() ||
    prepared.postKey !== expected.postKey ||
    prepared.action !== expected.action ||
    (expected.amountAtomic && prepared.amountAtomic !== expected.amountAtomic) ||
    !Number.isFinite(Date.parse(prepared.expiresAt)) ||
    Date.parse(prepared.expiresAt) <= now ||
    !isAddressEqual(prepared.transaction.from, expected.address) ||
    !isAddressEqual(prepared.transaction.to, expected.vaultAddress) ||
    prepared.transaction.data.toLowerCase() !==
      supportCall(expected.action, expected, expected.amountAtomic).toLowerCase()
  )
    throw new Error('INVALID_PREPARATION');
}
