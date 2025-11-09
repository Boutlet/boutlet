import { cn, toComma } from '~/lib/utils';

import useEvmLayoutLoaderData from '../hooks/use-evm-layout-loader-data';
import EvmTransactionsPagination from './evm-transactions-pagenation';

interface Props {
  txCount: number;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export default function EvmTransactionsInfoHeader({
  txCount,
  currentPage,
  totalPages,
  onPageChange,
  className,
}: Props) {
  const { t } = useEvmLayoutLoaderData();

  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-3 @2xl:flex-row @2xl:items-center',
        className,
      )}
    >
      <h2 className="flex gap-3 text-xl font-medium">
        <span className="text-foreground/70">{t.explorer.transactions}</span>
        <span>{toComma(txCount)}</span>
      </h2>
      <div className="flex justify-end">
        <EvmTransactionsPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      </div>
    </div>
  );
}
