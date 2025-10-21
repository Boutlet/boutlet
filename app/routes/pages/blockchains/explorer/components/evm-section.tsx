import type { Network } from '~/common/network';

import type { ClientEvmBlock } from '../../types/explorer';
import EvmBlocks from './evm/evm-blocks';

interface Props {
  network: Network;
  evmBlocks: ClientEvmBlock[];
}

export default function EvmSection({ network, evmBlocks }: Props) {
  return (
    <section className="rounded-xl border bg-muted/30 p-3">
      <div className="mb-4">
        <h2>{network} Section</h2>
        <p>
          Latest {network} Blocks: {evmBlocks[0]?.number}
        </p>
      </div>
      <EvmBlocks network={network} evmBlocks={evmBlocks} />
    </section>
  );
}
