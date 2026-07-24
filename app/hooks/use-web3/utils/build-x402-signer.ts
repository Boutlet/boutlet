import type { Address, TypedDataDomain, TypedDataParameter, WalletClient } from 'viem';

export type X402EvmSigner = {
  address: Address;
  signTypedData: (args: {
    domain: TypedDataDomain;
    types: Record<string, readonly TypedDataParameter[]>;
    primaryType: string;
    message: Record<string, unknown>;
  }) => Promise<`0x${string}`>;
};

export function buildX402EvmSigner(
  walletClient: WalletClient,
  address: Address,
): X402EvmSigner {
  return {
    address,
    async signTypedData({ domain, types, primaryType, message }) {
      // MetaMask는 EIP-712 (eth_signTypedData_v4) 서명을 지원
      return walletClient.signTypedData({
        account: address,
        domain,
        types,
        primaryType,
        message,
      });
    },
  };
}
