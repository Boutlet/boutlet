import type { Network } from '~/common/network';
import NetworkIcon from '~/components/ui/network-icon';
import { toComma } from '~/lib/utils';

import type { ClientEthereumApr, ClientEvmBlock } from '../../types/explorer';
import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import BlocksSkeleton from './blocks-skeleton';
import ChainInfoSkeleton from './chain-info-skeleton';
import EvmBlocks from './evm/evm-blocks';

interface Props {
  isLoading: boolean;
  network: Network;
  evmBlocks: ClientEvmBlock[];
  ethereumApr?: ClientEthereumApr;
}

export default function EvmSection({
  isLoading,
  network,
  evmBlocks,
  ethereumApr,
}: Props) {
  const { t } = useExplorerLoaderData();

  return (
    <section className="rounded-xl bg-muted/30 p-2 shadow-sm dark:border dark:shadow-none">
      <div className="mb-4 p-2">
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
        <div className="mb-6 px-3">
          <div className="flex justify-between gap-4">
            {/* 마지막 블록 */}
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">
                {t.blockchains.latestBlock}
              </p>
              <p className="font-medium tabular-nums">{toComma(evmBlocks[0]?.number)}</p>
            </div>
            {/* 이더리움 APR */}
            {ethereumApr && (
              <div className="flex flex-col items-end space-y-0.5">
                <p className="text-[13px] text-foreground/60">
                  {t.blockchains.stakingApr}
                </p>
                <div className="flex items-baseline">
                  <p className="font-medium tabular-nums">
                    {toComma(ethereumApr.apr, 2)}
                  </p>
                  <span className="ml-[1px] text-[15px]">%</span>
                </div>
              </div>
            )}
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
