import type {
  ClientBitcoinBlock,
  ClientBitcoinFee,
  EstimatedNextBitcoinBlock,
} from '../../types/explorer';
import BitcoinBlocks from './bitcoin/bitcoin-blocks';

interface Props {
  bitcoinBlocks: ClientBitcoinBlock[];
  bitcoinFee?: ClientBitcoinFee;
  estimatedNextBitcoinBlock?: EstimatedNextBitcoinBlock;
}

export default function BitcoinSection({
  bitcoinBlocks,
  // bitcoinFee,
  estimatedNextBitcoinBlock,
}: Props) {
  return (
    <section className="rounded-xl border bg-muted/30 p-3">
      <div className="mb-4">
        <h2>Bitcoin Section</h2>
        <p>Latest Bitcoin Blocks: {bitcoinBlocks[0]?.height}</p>
      </div>
      <BitcoinBlocks
        bitcoinBlocks={bitcoinBlocks}
        estimatedNextBitcoinBlock={estimatedNextBitcoinBlock}
      />
    </section>
  );
}
