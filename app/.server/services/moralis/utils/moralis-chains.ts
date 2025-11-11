import { Network } from '~/common/network';

export const moralisChainFromNetwork = (network: Network): string => {
  switch (network) {
    case Network.ETHEREUM:
      return 'eth';
    case Network.BASE:
      return 'base';
    case Network.POLYGON:
      return 'polygon';
    case Network.ARBITRUM:
      return 'arbitrum';
    case Network.OPTIMISM:
      return 'optimism';
    case Network.AVALANCHE:
      return 'avalanche';
    default:
      throw new Error(`Unsupported network: ${network}`);
  }
};
