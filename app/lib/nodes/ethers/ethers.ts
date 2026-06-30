import CryptoJS from 'crypto-js';
import { JsonRpcProvider } from 'ethers';

import { Network } from '~/common/network';
import { getEvmRpcUrls, setEvmRpcStatus } from '~/lib/evm/evm-pools';

const { AES, enc } = CryptoJS;

// https://developer.metamask.io/key/settings
const INFURA_API_KEY =
  'U2FsdGVkX1/UTzvyJV/DruQ3m6iu6hwYHH0KD+R7/1iRf/wcHqvOM1FIxZXbKHahOFnlq2vUuiq1DURxJ5nLWA==';
const getKey = () => AES.decrypt(INFURA_API_KEY, 'b5o6urum56').toString(enc.Utf8);

export const EVM_CHAIN_ID: { [key in Network]?: number } = {
  [Network.ETHEREUM]: 1,
  [Network.BASE]: 8453,
  [Network.GIWA_SEPOLIA]: 91342,
};

export const EVM_RPC_URL: { [key in Network]?: string } = {
  [Network.ETHEREUM]: `https://mainnet.infura.io/v3/${getKey()}`,
  [Network.BASE]: `https://base-mainnet.infura.io/v3/${getKey()}`,
  [Network.GIWA_SEPOLIA]: `https://sepolia-rpc.giwa.io`,
};

export const EVM_PROVIDERS: { [key in Network]?: JsonRpcProvider } = {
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

export const EVM_NETWORKS: { [key in Network]?: string } = {
  [Network.ETHEREUM]: 'mainnet',
  [Network.BASE]: 'base',
  [Network.GIWA_SEPOLIA]: 'giwa-sepolia',
};

export const evmProvider = (network: Network) => {
  const provider = EVM_PROVIDERS[network];
  if (!provider) throw new Error(`EVM provider not found for network: ${network}`);
  return provider;
};

const liveEvmProviders: { [key in Network]?: JsonRpcProvider } = {};

export const evmProviderFromPools = async (network: Network | string) => {
  if (liveEvmProviders[network]) {
    return liveEvmProviders[network]!;
  }
  const urls = getEvmRpcUrls(network as Network);
  for (const url of urls) {
    try {
      const provider = new JsonRpcProvider(url, {
        name: EVM_NETWORKS[network]!,
        chainId: EVM_CHAIN_ID[network]!,
      });
      // 간단한 요청으로 연결 테스트
      await provider.getBlockNumber();
      liveEvmProviders[network] = provider;
      return provider;
    } catch (error) {
      console.warn(`EVM RPC URL failed: ${url}`, error);
      setEvmRpcStatus(network as Network, url, 0); // 사용 불가로 표시
      continue;
    }
  }
};
