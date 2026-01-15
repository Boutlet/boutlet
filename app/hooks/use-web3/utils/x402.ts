import type { Address, WalletClient } from 'viem';

type X402EvmSigner = {
  address: Address;
  signTypedData: (args: {
    domain: any;
    types: any;
    primaryType: string;
    message: any;
  }) => Promise<`0x${string}`>;
};

export function makeX402EvmSigner(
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
