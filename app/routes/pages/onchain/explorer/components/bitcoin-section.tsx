import type { ClientBitcoinBlock } from '../../types/explorer';
import BitcoinBlocks from './bitcoin/bitcoin-blocks';

interface Props {
  bitcoinBlocks: ClientBitcoinBlock[];
}

export default function BitcoinSection({ bitcoinBlocks }: Props) {
  return (
    <section className="rounded-xl border bg-muted/30 p-3">
      <div className="mb-4">
        <h2>Bitcoin Section</h2>
        <p>Latest Bitcoin Blocks: {bitcoinBlocks[0]?.height}</p>
      </div>
      <BitcoinBlocks bitcoinBlocks={bitcoinBlocks} />
    </section>
  );
}
