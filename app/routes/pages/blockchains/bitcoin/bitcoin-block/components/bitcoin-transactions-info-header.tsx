import { cn, toComma } from '~/lib/utils';

import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';
import BitcoinTransactionsPagination from './bitcoin-transactions-pagination';

interface Props {
  txCount: number;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export default function BitcoinTransactionsInfoHeader({
  txCount,
  currentPage,
  totalPages,
  onPageChange,
  className,
}: Props) {
  const { t } = useBitcoinLayoutLoaderData();

  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-3 @2xl:flex-row @2xl:items-center',
        className,
      )}
    >
      <h2 className="flex gap-3 text-2xl font-medium">
        <span className="text-foreground/70">{t.explorer.transactions}</span>
        <span>{toComma(txCount)}</span>
      </h2>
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
