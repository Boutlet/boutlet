import { Network } from '~/common/network';

export const networkFromOpensea = (openseaChain: string): Network => {
  switch (openseaChain) {
    case 'arbitrum':
      return Network.ARBITRUM;
    case 'base':
      return Network.BASE;
    case 'bnb':
      return Network.BSC;
    case 'ethereum':
      return Network.ETHEREUM;
    case 'optimism':
      return Network.OPTIMISM;
    case 'matic':
      return Network.POLYGON;
    case 'abstract':
    case 'ape_chain':
    case 'linea':
    case 'mantle':
    default:
      return null;
  }
};

export const networkToOpensea = (network: Network) => {
  switch (network) {
    case Network.ARBITRUM:
      return 'arbitrum';
    case Network.BASE:
      return 'base';
    case Network.ETHEREUM:
      return 'ethereum';
    case Network.OPTIMISM:
      return 'optimism';
    case Network.POLYGON:
      return 'matic';
    default:
      return null;
  }
};
