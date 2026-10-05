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
  options?: {
    assertCurrent: () => void;
    request: <T>(task: () => Promise<T>) => Promise<T>;
  },
): X402EvmSigner {
  return {
    address,
    async signTypedData({ domain, types, primaryType, message }) {
      options?.assertCurrent();
      const request = () =>
        walletClient.signTypedData({
          account: address,
          domain,
          types,
          primaryType,
          message,
        });
      const signature = await (options ? options.request(request) : request());
      options?.assertCurrent();
      return signature;
    },
  };
}
