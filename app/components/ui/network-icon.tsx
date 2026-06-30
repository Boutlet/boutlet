import { Network } from '~/common/network';
import LayerGroup from '~/components/svg/layer-group.svg?react';
import Arbitrum from '~/components/svg/networks/arbitrum.svg?react';
import Avalanche from '~/components/svg/networks/avalanche.svg?react';
import Base from '~/components/svg/networks/base.svg?react';
import Bitcoin from '~/components/svg/networks/bitcoin.svg?react';
import Bnb from '~/components/svg/networks/bnb.svg?react';
import Cosmos from '~/components/svg/networks/cosmos.svg?react';
import Ethereum from '~/components/svg/networks/ethereum.svg?react';
import Giwa from '~/components/svg/networks/giwa.svg?react';
import Linea from '~/components/svg/networks/linea.svg?react';
import Moonriver from '~/components/svg/networks/moonriver.svg?react';
import Near from '~/components/svg/networks/near.svg?react';
import Optimism from '~/components/svg/networks/optimism.svg?react';
import Polygon from '~/components/svg/networks/polygon.svg?react';
import Solana from '~/components/svg/networks/solana.svg?react';
import Sui from '~/components/svg/networks/sui.svg?react';
import Ton from '~/components/svg/networks/ton.svg?react';
import Tron from '~/components/svg/networks/tron.svg?react';
import ZkSync from '~/components/svg/networks/zksync.svg?react';
import { cn } from '~/lib/utils';

import NetworkSvg from './network-svg';

interface Props {
  network?: string;
  className?: string;
}

export default function NetworkIcon({ network, className }: Props) {
  switch (network) {
    case Network.BITCOIN:
      return <Bitcoin className={className} />;
    case Network.ETHEREUM:
      return <Ethereum className={className} />;
    case Network.BASE:
      return <Base className={className} />;
    case Network.GIWA_SEPOLIA:
      return <Giwa className={className} />;
    case Network.SOLANA:
      return <Solana className={className} />;
    case Network.POLYGON:
    case Network.POLYGON_ZK:
      return <Polygon className={className} />;
    case Network.ARBITRUM:
      return <Arbitrum className={className} />;
    case Network.OPTIMISM:
      return <Optimism className={className} />;
    case Network.AVALANCHE:
    case Network.AVALANCHE_C:
      return <Avalanche className={className} />;
    case Network.NEAR:
      return <Near className={className} />;
    case Network.TON:
      return <Ton className={className} />;
    case Network.COSMOS:
      return <Cosmos className={className} />;
    case Network.TRON:
      return <Tron className={className} />;
    case Network.SUI:
      return <Sui className={className} />;
    case Network.LINEA:
      return <Linea className={className} />;
    case Network.BSC:
    case Network.BBC:
      return <Bnb className={className} />;
    case 'moonriver':
      return <Moonriver className={className} />;
    case 'zksyncera':
      return <ZkSync className={className} />;
    case 'dogecoin':
    case 'xrp':
    case 'litecoin':
    case 'polkadot':
    case 'gnosis':
    case 'algorand':
    case 'harmony':
    case 'aptos':
    case 'tezos':
    case 'scroll':
    case 'sei':
    case 'sonic':
    case 'cardano':
    case 'bitcoin-cash':
    case 'hedera':
    case 'stacks':
    case 'xdc':
    case 'stellar':
      return (
        <div className={cn('relative', className)}>
          <NetworkSvg
            network={network}
            className={cn(
              'absolute inset-px rounded-full [&>svg]:grayscale [&>svg]:filter',
            )}
          />
        </div>
      );
    default:
      return <LayerGroup className={className} />;
  }
}
