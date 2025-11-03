import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';
import { useState } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Skeleton } from '~/components/ui/skeleton';
import useObserver from '~/hooks/use-observer';
import { bitcoinAddressTxs } from '~/lib/nodes/mempool/mempool-blocks';
import { toComma } from '~/lib/utils';

import BitcoinTransaction from '../../bitcoin-block/components/bitcoin-transaction';
import useBitcoinLayoutLoaderData from '../../hooks/use-bitcoin-layout-loader-data';

interface Props {
  address: string;
  txCount: number;
  txs: Tx[];
  className?: string;
}

export default function BitcoinTransactionsInfoScrolling({
  address,
  txCount,
  txs,
  className,
}: Props) {
  const { t } = useBitcoinLayoutLoaderData();
  const [additionalTxs, setAdditionalTxs] = useState<Tx[][]>([]);
  const [cursor, setCursor] = useState<string | null>(
    txs.length >= 50 ? txs[txs.length - 1].txid : null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const getMoreTxs = async () => {
    setIsLoading(true);
    try {
      const moreTxs = await bitcoinAddressTxs(address, cursor);
      if (moreTxs.length > 0) {
        setAdditionalTxs((prevTxs) => [...prevTxs, moreTxs]);
        setCursor(moreTxs[moreTxs.length - 1].txid);
      } else {
        setCursor(null);
      }
    } catch (error) {
      console.error('Error loading more transactions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // * 무한 스크롤
  const { observerTarget } = useObserver(
    additionalTxs,
    async () => {
      await getMoreTxs();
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
        <span>{toComma(txCount)}</span>
      </h2>
      <BlurFadeIn>
        <BlurFadeInContent key={`${address}-${txs?.[0]?.txid ?? ''}`}>
          <div className="my-4 space-y-7">
            {txs.length === 0 && (
              <p className="py-8 text-center text-muted-foreground">
                {t.explorer.noTransactionsYet}
              </p>
            )}
            {txs.length > 0 && txs.map((tx, i) => <BitcoinTransaction key={i} tx={tx} />)}
          </div>
        </BlurFadeInContent>
        {additionalTxs.map((additionalTxsBatch) => (
          <BlurFadeInContent key={`${address}-${additionalTxsBatch?.[0]?.txid ?? ''}`}>
            <AdditionalTxs address={address} additionalTxs={additionalTxsBatch} />
          </BlurFadeInContent>
        ))}
      </BlurFadeIn>
      {isLoading && <AdditionalTxsSkeleton />}
      {!isLoading && cursor && <div ref={observerTarget} />}
    </div>
  );
}

const AdditionalTxs = ({
  address,
  additionalTxs,
}: {
  address: string;
  additionalTxs: Tx[];
}) => {
  return (
    <BlurFadeInContent key={`${address}-${additionalTxs?.[0]?.txid ?? ''}`}>
      <div className="my-7 space-y-7">
        {additionalTxs.length > 0 &&
          additionalTxs.map((tx, i) => <BitcoinTransaction key={i} tx={tx} />)}
      </div>
    </BlurFadeInContent>
  );
};

const AdditionalTxsSkeleton = () => {
  return (
    <div className="my-7 space-y-7">
      {Array.from({ length: 1 }).map((_, i) => (
        <div key={i} className="mb-6 grid h-64 grid-cols-1 rounded-xl border">
          <div className="px-5 py-4">
            <Skeleton className="h-7 w-3/4" />
          </div>
          <div className="grid grid-cols-1 gap-2 px-5 py-4">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-6 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
};
