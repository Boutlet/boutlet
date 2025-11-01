import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { useEffect } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import useQueries from '~/hooks/use-queries';
import { toComma } from '~/lib/utils';

import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';
import BitcoinTransaction from './bitcoin-transaction';
import BitcoinTransactionsPagination from './bitcoin-transactions-pagination';

const PAGE_SIZE = 25;

interface Props {
  txCount: number;
  txs: Tx[];
  className?: string;
}

export default function BitcoinTransactionsInfo({ txCount, txs, className }: Props) {
  const { t } = useBitcoinLayoutLoaderData();
  const [queries, setQueries] = useQueries<{ page?: string }>();
  const totalPages = Math.ceil(txCount / PAGE_SIZE);

  useEffect(() => {
    if (!queries.page) {
      setQueries((params) => {
        params.set('page', '1');
        return params;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePageChange = (page: number) => {
    setQueries((params) => {
      params.set('page', page.toString());
      return params;
    });
  };

  return (
    <div className={className}>
      <div className="flex flex-col justify-between gap-3 t:flex-row t:items-center">
        <h2 className="flex gap-3 text-2xl font-medium">
          <span className="text-foreground/70">{t.explorer.transactions}</span>
          <span>{toComma(txCount)}</span>
        </h2>
        <div className="flex justify-end">
          <BitcoinTransactionsPagination
            currentPage={parseInt(queries.page) ?? 1}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      </div>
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
          currentPage={parseInt(queries.page) ?? 1}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
      </div>
    </div>
  );
}
