import { Network } from '~/common/network';

export const EVM_RPC_POOLS: {
  [key in Network]?: string[];
} = {
  [Network.ETHEREUM]: [
    'https://ethereum-public.nodies.app',
    'https://ethereum-rpc.publicnode.com',
    'https://1rpc.io/holesky',
    'https://1.rpc.thirdweb.com/270af101d6657ef675e444818c5f628c',
  ],
  [Network.BASE]: [
    'https://mainnet.base.org',
    'https://base-public.nodies.app',
    'https://1rpc.io/base',
    'https://base-rpc.publicnode.com',
    'https://8453.rpc.thirdweb.com/270af101d6657ef675e444818c5f628c',
  ],
  [Network.GIWA_SEPOLIA]: ['https://sepolia-rpc.giwa.io'],
  [Network.ARBITRUM]: [
    'https://arbitrum-one-rpc.publicnode.com',
    'https://1rpc.io/arb',
    'https://42161.rpc.thirdweb.com/270af101d6657ef675e444818c5f628c',
  ],
  [Network.POLYGON]: [
    'https://polygon-bor-rpc.publicnode.com',
    'https://1rpc.io/matic',
    'https://137.rpc.thirdweb.com/270af101d6657ef675e444818c5f628c',
  ],
  [Network.AVALANCHE_C]: [
    'https://avalanche-c-chain-rpc.publicnode.com',
    'https://1rpc.io/avax/c',
    'https://43114.rpc.thirdweb.com/270af101d6657ef675e444818c5f628c',
  ],
};

// 이더리움 풀 상태
// 0 = 사용 불가, 1 = 미확인, 2 = 정상
const evmRpcPools = {
  [Network.ETHEREUM]: EVM_RPC_POOLS[Network.ETHEREUM]!.reduce(
    (acc, url) => {
      acc[url] = 1;
      return acc;
    },
    {} as Record<string, number>,
  ),
  [Network.BASE]: EVM_RPC_POOLS[Network.BASE]!.reduce(
    (acc, url) => {
      acc[url] = 1;
      return acc;
    },
    {} as Record<string, number>,
  ),
  [Network.GIWA_SEPOLIA]: EVM_RPC_POOLS[Network.GIWA_SEPOLIA]!.reduce(
    (acc, url) => {
      acc[url] = 1;
      return acc;
    },
    {} as Record<string, number>,
  ),
  [Network.ARBITRUM]: EVM_RPC_POOLS[Network.ARBITRUM]!.reduce(
    (acc, url) => {
      acc[url] = 1;
      return acc;
    },
    {} as Record<string, number>,
  ),
  [Network.POLYGON]: EVM_RPC_POOLS[Network.POLYGON]!.reduce(
    (acc, url) => {
      acc[url] = 1;
      return acc;
    },
    {} as Record<string, number>,
  ),
  [Network.AVALANCHE_C]: EVM_RPC_POOLS[Network.AVALANCHE_C]!.reduce(
    (acc, url) => {
      acc[url] = 1;
      return acc;
    },
    {} as Record<string, number>,
  ),
};

export const getEvmRpcUrls = (network: Network): string[] => {
  const rpcPool = Object.keys(evmRpcPools[network]).filter(
    (url) => evmRpcPools[network][url] !== 0,
  );
  return rpcPool;
};

export const setEvmRpcStatus = (network: Network, url: string, status: number) => {
  if (evmRpcPools[network] && evmRpcPools[network][url] !== undefined) {
    evmRpcPools[network][url] = status;
  }
};
