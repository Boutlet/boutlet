import CryptoJS from 'crypto-js';
import { JsonRpcProvider } from 'ethers';

import { Network } from '~/common/network';

const { AES, enc } = CryptoJS;

// https://developer.metamask.io/key/settings
const INFURA_API_KEY =
  'U2FsdGVkX1/UTzvyJV/DruQ3m6iu6hwYHH0KD+R7/1iRf/wcHqvOM1FIxZXbKHahOFnlq2vUuiq1DURxJ5nLWA==';
const getKey = () => AES.decrypt(INFURA_API_KEY, 'b5o6urum56').toString(enc.Utf8);

export const EVM_CHAIN_ID: { [key in Network]?: number } = {
  [Network.ETHEREUM]: 1,
  [Network.BASE]: 8453,
};

export const EVM_RPC_URL: { [key in Network]?: string } = {
  [Network.ETHEREUM]: `https://mainnet.infura.io/v3/${getKey()}`,
  [Network.BASE]: `https://base-mainnet.infura.io/v3/${getKey()}`,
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
};

export const EVM_NETWORKS: { [key in Network]?: string } = {
  [Network.ETHEREUM]: 'mainnet',
  [Network.BASE]: 'base',
};

export const evmProvider = (network: Network) => {
  const provider = EVM_PROVIDERS[network];
  if (!provider) throw new Error(`EVM provider not found for network: ${network}`);
  return provider;
};
