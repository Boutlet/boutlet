import { type Block, TransactionResponse } from 'ethers';

import type { Network } from '~/common/network';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';

import useEvmLayoutLoaderData from '../hooks/use-evm-layout-loader-data';
import EvmTransaction from './evm-transaction';
import EvmTransactionsPagination from './evm-transactions-pagenation';

interface Props {
  network: Network;
  block: Block;
  txs: TransactionResponse[];
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export default function EvmTransactionsInfo({
  network,
  block,
  txs,
  currentPage,
  totalPages,
  onPageChange,
  className,
}: Props) {
  const { t } = useEvmLayoutLoaderData();

  return (
    <div className={className}>
      <BlurFadeIn>
        <BlurFadeInContent key={txs?.[0]?.hash ?? ''}>
          <div className="my-4 space-y-7">
            {txs.length === 0 && <p>{t.explorer.noTransactions}</p>}
            {txs.length > 0 &&
              txs.map((tx, i) => (
                <EvmTransaction key={i} network={network} block={block} tx={tx} />
              ))}
          </div>
        </BlurFadeInContent>
      </BlurFadeIn>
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
