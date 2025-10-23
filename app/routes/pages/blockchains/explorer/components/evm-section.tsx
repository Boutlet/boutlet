import { formatUnits } from 'ethers';

import type { Network } from '~/common/network';
import NetworkIcon from '~/components/ui/network-icon';
import { toComma } from '~/lib/utils';

import type { ClientEvmBlock } from '../../types/explorer';
import { useEvmTps } from '../hooks/use-evm-tps';
import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import BlocksSkeleton from './blocks-skeleton';
import ChainInfoSkeleton from './chain-info-skeleton';
import EvmBlocks from './evm/evm-blocks';

interface Props {
  isLoading: boolean;
  network: Network;
  evmBlocks: ClientEvmBlock[];
}

export default function EvmSection({ isLoading, network, evmBlocks }: Props) {
  const { t } = useExplorerLoaderData();
  const tps = useEvmTps(evmBlocks);

  return (
    <section className="@container rounded-xl bg-muted/30 p-2 pb-4 shadow-sm dark:border dark:shadow-none">
      <div className="mb-4 p-3 @md:px-4">
        <h2 className="flex items-center gap-1.5 text-xl font-medium">
          <NetworkIcon
            network={network}
            className={`size-6 text-${network === 'base' ? 'base-net' : network}`}
          />
          {t.networks[network]}
        </h2>
      </div>
      {isLoading ? (
        <ChainInfoSkeleton />
      ) : (
        <div className="mb-8 px-4 @md:px-7 @lg:px-10">
          <div className="flex justify-between gap-4">
            {/* 마지막 블록 */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">
                {t.blockchains.latestBlock}
              </p>
              <p className="font-medium tabular-nums">{toComma(evmBlocks[0]?.number)}</p>
            </div>
            {/* TPS */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">{t.blockchains.tps}</p>
              <p className="font-medium tabular-nums">{toComma(tps, 0)}</p>
            </div>
            {/* Base Fee Per Gas */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">
                {t.blockchains.baseFeePerGas}
              </p>
              <div className="flex items-baseline">
                <p className="font-medium tabular-nums">
                  {toComma(formatUnits(evmBlocks[0].baseFeePerGas, 'gwei'), 4)}
                </p>
                <span className="ml-0.5 text-[15px]">Gwei</span>
              </div>
            </div>
          </div>
        </div>
      )}
      {isLoading ? (
        <BlocksSkeleton />
      ) : (
        <EvmBlocks network={network} evmBlocks={evmBlocks} />
      )}
    </section>
  );
}
