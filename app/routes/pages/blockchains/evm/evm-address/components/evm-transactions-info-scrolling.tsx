import { useState } from 'react';

import type {
  MoralisWalletHistory,
  MoralisWalletHistoryResponse,
} from '~/.server/services/moralis/types/moralis-wallet-history';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Skeleton } from '~/components/ui/skeleton';
import useObserver from '~/hooks/use-observer';
import { fetchJson, formatQuery, toComma } from '~/lib/utils';

import useEvmAddressLoaderData from '../hooks/use-evm-tx-loader-data';
import EvmTransactionWithFetch from './evm-transaction-with-fetch';

interface Props {
  isContract: boolean;
  txCount: number;
  walletHistory: MoralisWalletHistory[];
  cursor: string | null;
  onCursorChange: (value?: string) => void;
  className?: string;
}

export default function EvmTransactionsInfoScrolling({
  isContract,
  txCount,
  walletHistory,
  cursor,
  onCursorChange,
  className,
}: Props) {
  const { t, network, address } = useEvmAddressLoaderData();
  const [additionalHistory, setAdditionalHistory] = useState<MoralisWalletHistory[][]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const fetchMoreWalletHistory = async () => {
    setIsLoading(true);
    try {
      const path = `/api/blockchains/${network}/addresses/${address}/txs`;
      const query = formatQuery({
        cursor,
      });
      const moreHistory = await fetchJson<MoralisWalletHistoryResponse>(
        `${path}?${query}`,
      );
      if (!moreHistory || moreHistory.result.length === 0) {
        onCursorChange(null);
        return;
      }
      document.startViewTransition(() => {
        setAdditionalHistory((prev) => [...prev, moreHistory.result as any]);
        onCursorChange(moreHistory.cursor ?? null);
      });
    } catch (error) {
      console.error('Error loading more transactions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // * 무한 스크롤
  const { observerTarget } = useObserver(
    additionalHistory,
    async () => {
      await fetchMoreWalletHistory();
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  return (
    <div className={className}>
      <h2 className="flex gap-3 text-xl font-medium">
        <span className="text-foreground/70">{t.explorer.transactions}</span>
        {!isContract && <span>{toComma(txCount)}</span>}
      </h2>
      <BlurFadeIn>
        <BlurFadeInContent
          key={walletHistory.length > 0 ? walletHistory[0].hash : 'no-txs'}
        >
          <div className="my-4 space-y-7">
            {network !== 'giwa-sepolia' && walletHistory.length === 0 && (
              <p className="py-8 text-center text-muted-foreground">
                {t.explorer.noTransactionsYet}
              </p>
            )}
            {walletHistory.length > 0 &&
              walletHistory.map((history, i) => (
                <EvmTransactionWithFetch
                  key={i}
                  txHash={history.hash}
                  history={history}
                />
              ))}
          </div>
        </BlurFadeInContent>
        {additionalHistory.map((additionalHistoryBatch) => (
          <BlurFadeInContent
            key={`${address}-${additionalHistoryBatch?.[0]?.hash ?? ''}`}
          >
            <AdditionalHistory
              address={address}
              additionalHistory={additionalHistoryBatch}
            />
          </BlurFadeInContent>
        ))}
      </BlurFadeIn>
      {isLoading && <AdditionalHistorySkeleton />}
      {!isLoading && cursor && <div ref={observerTarget} />}
    </div>
  );
}

const AdditionalHistory = ({
  address,
  additionalHistory,
}: {
  address: string;
  additionalHistory: MoralisWalletHistory[];
}) => {
  return (
    <BlurFadeInContent key={`${address}-${additionalHistory?.[0]?.hash ?? ''}`}>
      <div className="my-7 space-y-7">
        {additionalHistory.length > 0 &&
          additionalHistory.map((history, i) => (
            <EvmTransactionWithFetch key={i} txHash={history.hash} history={history} />
          ))}
      </div>
    </BlurFadeInContent>
  );
};

export const AdditionalHistorySkeleton = () => {
  return (
    <div className="my-7 h-59.25 space-y-7">
      {Array.from({ length: 1 }).map((_, i) => (
        <div key={i} className="mb-6 grid h-64 grid-cols-1 rounded-xl border">
          <div className="px-5 py-5">
            <Skeleton className="h-7 w-3/4" />
          </div>
          <div className="grid grid-cols-2 gap-2 px-5 py-5">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-5 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
};
