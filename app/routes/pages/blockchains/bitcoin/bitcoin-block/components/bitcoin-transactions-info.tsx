import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';

import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';
import BitcoinTransaction from './bitcoin-transaction';
import BitcoinTransactionsPagination from './bitcoin-transactions-pagination';

interface Props {
  txs: Tx[];
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export default function BitcoinTransactionsInfo({
  txs,
  currentPage,
  totalPages,
  onPageChange,
  className,
}: Props) {
  const { t } = useBitcoinLayoutLoaderData();

  return (
    <div className={className}>
      <BlurFadeIn>
        <BlurFadeInContent key={txs?.[0]?.txid ?? ''}>
          <div className="my-4 space-y-7">
            {txs.length === 0 && <p>{t.explorer.noTransactions}</p>}
            {txs.length > 0 && txs.map((tx, i) => <BitcoinTransaction key={i} tx={tx} />)}
          </div>
        </BlurFadeInContent>
      </BlurFadeIn>
      <div className="flex justify-end">
        <BitcoinTransactionsPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      </div>
    </div>
  );
}
