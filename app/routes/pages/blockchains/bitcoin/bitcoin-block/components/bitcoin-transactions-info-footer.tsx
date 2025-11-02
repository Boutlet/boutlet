import { useEffect } from 'react';

import useQueries from '~/hooks/use-queries';

import BitcoinTransactionsPagination from './bitcoin-transactions-pagination';

const PAGE_SIZE = 25;

interface Props {
  txCount: number;
}

export default function BitcoinTransactionsInfoFooter({ txCount }: Props) {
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
    <div className="flex justify-end">
      <BitcoinTransactionsPagination
        currentPage={parseInt(queries.page) ?? 1}
        totalPages={totalPages}
        onPageChange={handlePageChange}
      />
    </div>
  );
}
