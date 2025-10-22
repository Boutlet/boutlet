import type { Network } from '~/common/network';
import NetworkIcon from '~/components/ui/network-icon';
import { toComma } from '~/lib/utils';

import type { ClientEvmBlock } from '../../types/explorer';
import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import BlocksSkeleton from './blocks-skeleton';
import EvmBlocks from './evm/evm-blocks';

interface Props {
  isLoading: boolean;
  network: Network;
  evmBlocks: ClientEvmBlock[];
}

export default function EvmSection({ isLoading, network, evmBlocks }: Props) {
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
      {isLoading ? null : (
        <div className="mb-6 px-3">
          <div className="mt-5 flex justify-between gap-4">
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">마지막 블록</p>
              <p className="font-medium tabular-nums">{toComma(evmBlocks[0]?.number)}</p>
            </div>
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">평균 TPS</p>
              <p className="font-medium tabular-nums">{toComma(evmBlocks[0]?.number)}</p>
            </div>
            <div className="flex flex-col items-end space-y-0.5">
              <p className="text-[13px] text-foreground/60">중간 수수료</p>
              <p className="font-medium tabular-nums">{toComma(evmBlocks[0]?.number)}</p>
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
