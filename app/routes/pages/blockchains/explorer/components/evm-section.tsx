import type { Network } from '~/common/network';

import type { ClientEvmBlock } from '../../types/explorer';
import BlocksSkeleton from './blocks-skeleton';
import EvmBlocks from './evm/evm-blocks';

interface Props {
  isLoading: boolean;
  network: Network;
  evmBlocks: ClientEvmBlock[];
}

export default function EvmSection({ isLoading, network, evmBlocks }: Props) {
  return (
    <section className="rounded-xl bg-muted/30 p-2 shadow-sm dark:border dark:shadow-none">
      <div className="mb-4">
        <h2>{network} Section</h2>
        <p>
          Latest {network} Blocks: {evmBlocks[0]?.number}
        </p>
      </div>
      {isLoading ? (
        <BlocksSkeleton />
      ) : (
        <EvmBlocks network={network} evmBlocks={evmBlocks} />
      )}
    </section>
  );
}
