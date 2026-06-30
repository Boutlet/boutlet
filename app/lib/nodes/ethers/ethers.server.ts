import { JsonRpcProvider } from 'ethers';

import { env } from '~/.server/lib/utils';
import { Network } from '~/common/network';

import { EVM_CHAIN_ID } from './ethers';

const EVM_RPC_URL: { [key in Network]?: string } = {
  [Network.ETHEREUM]: env('ETHEREUM_RPC_URL'),
  [Network.BASE]: env('BASE_RPC_URL'),
  [Network.GIWA_SEPOLIA]: env('GIWA_SEPOLIA_RPC_URL'),
};

const EVM_PROVIDERS: { [key in Network]?: JsonRpcProvider } = {
  [Network.ETHEREUM]: new JsonRpcProvider(EVM_RPC_URL[Network.ETHEREUM], {
    name: 'mainnet',
    chainId: EVM_CHAIN_ID[Network.ETHEREUM]!,
  }),
  [Network.BASE]: new JsonRpcProvider(EVM_RPC_URL[Network.BASE], {
    name: 'base',
    chainId: EVM_CHAIN_ID[Network.BASE]!,
  }),
  [Network.GIWA_SEPOLIA]: new JsonRpcProvider(EVM_RPC_URL[Network.GIWA_SEPOLIA], {
    name: 'giwa-sepolia',
    chainId: EVM_CHAIN_ID[Network.GIWA_SEPOLIA]!,
  }),
};

export const serverEvmProvider = (network: Network) => {
  const provider = EVM_PROVIDERS[network];
  if (!provider) throw new Error(`EVM provider not found for network: ${network}`);
  return provider;
};
