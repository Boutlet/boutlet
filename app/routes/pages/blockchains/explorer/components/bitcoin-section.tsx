import type {
  ClientBitcoinBlock,
  ClientBitcoinFee,
  EstimatedNextBitcoinBlock,
} from '../../types/explorer';
import BitcoinBlocks from './bitcoin/bitcoin-blocks';
import BlocksSkeleton from './blocks-skeleton';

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
  return (
    <section className="rounded-xl bg-muted/30 p-2 shadow-sm dark:border dark:shadow-none">
      <div className="mb-4">
        <h2>Bitcoin Section</h2>
        <p>Latest Bitcoin Blocks: {bitcoinBlocks[0]?.height}</p>
      </div>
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
