import NetworkIcon from '~/components/ui/network-icon';
import { toComma } from '~/lib/utils';

import type {
  ClientBitcoinBlock,
  ClientBitcoinFee,
  EstimatedNextBitcoinBlock,
} from '../../types/explorer';
import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import BitcoinBlocks from './bitcoin/bitcoin-blocks';
import BlocksSkeleton from './blocks-skeleton';
import ChainInfoSkeleton from './chain-info-skeleton';

interface Props {
  isLoading: boolean;
  bitcoinBlocks: ClientBitcoinBlock[];
  bitcoinFee?: ClientBitcoinFee;
  estimatedNextBitcoinBlock?: EstimatedNextBitcoinBlock;
}

export default function BitcoinSection({
  isLoading,
  bitcoinBlocks,
  // bitcoinFee,
  estimatedNextBitcoinBlock,
}: Props) {
  const { t } = useExplorerLoaderData();

  return (
    <section className="rounded-xl bg-muted/30 p-2 shadow-sm dark:border dark:shadow-none">
      <div className="mb-4 p-2">
        <h2 className="flex items-center gap-1.5 text-xl font-medium">
          <NetworkIcon network="bitcoin" className="size-6 text-bitcoin" />
          {t.networks.bitcoin}
        </h2>
      </div>
      {isLoading ? (
        <ChainInfoSkeleton />
      ) : (
        <div className="mb-6 px-3">
          <div className="flex justify-between gap-4">
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">
                {t.blockchains.latestBlock}
              </p>
              <p className="font-medium tabular-nums">
                {toComma(bitcoinBlocks[0]?.height)}
              </p>
            </div>
          </div>
        </div>
      )}
      {isLoading ? (
        <BlocksSkeleton />
      ) : (
        <BitcoinBlocks
          bitcoinBlocks={bitcoinBlocks}
          estimatedNextBitcoinBlock={estimatedNextBitcoinBlock}
        />
      )}
    </section>
  );
}
