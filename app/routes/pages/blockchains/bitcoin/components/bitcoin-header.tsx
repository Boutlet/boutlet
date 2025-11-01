import type { FeesRecommended } from '@mempool/mempool.js/lib/interfaces/bitcoin/fees';
import { useEffect, useState } from 'react';

import { Link } from '~/components/ui/link';
import NetworkIcon from '~/components/ui/network-icon';
import { Skeleton } from '~/components/ui/skeleton';
import { useScrollY } from '~/hooks/use-scroll';
import { cn } from '~/lib/utils';

import useBitcoinLayoutLoaderData from '../hooks/use-bitcoin-layout-loader-data';
import BitcoinSearch from './bitcoin-search';

export default function BitcoinHeader() {
  const { t, recommendedFee: promiseRecommendedFee } = useBitcoinLayoutLoaderData();
  const [recommendedFee, setRecommendedFee] = useState<FeesRecommended | null>(null);
  const [isLoadingFee, setIsLoadingFee] = useState(true);
  useEffect(() => {
    if (
      promiseRecommendedFee &&
      promiseRecommendedFee instanceof Promise &&
      isLoadingFee
    ) {
      promiseRecommendedFee
        .then((data) => {
          setRecommendedFee(data);
          setIsLoadingFee(false);
        })
        .catch((error) => {
          console.error('Error loading recommended fee:', error);
          setIsLoadingFee(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseRecommendedFee]);

  const scrollY = useScrollY();

  return (
    <aside
      className={cn(
        'sticky top-[var(--header-m-h)] z-10 t:top-[var(--header-t-h)] d:top-[var(--header-d-h)]',
        '@container bg-background/95 px-4 py-2 transition-[border-bottom] duration-75 t:py-3 d:bg-background d:shadow-none dark:shadow-none',
        { 'shadow-sm': scrollY > 12, 'd:border-b dark:border-b': scrollY > 12 },
      )}
    >
      <div className="flex w-full flex-col flex-wrap justify-between gap-2 t:flex-row t:items-center">
        <div className="flex items-center justify-between gap-4 t:justify-start">
          <Link
            to={{ pathname: '/blockchains/explorer' }}
            className="flex items-center gap-1"
          >
            <NetworkIcon network="bitcoin" className="size-6 text-bitcoin" />
            <h1 className="text-lg font-semibold">
              <span className="text-bitcoin/80">{t.networks.bitcoin}</span>
              <span className="ml-1 text-foreground/60">{t.navigation.explorer}</span>
            </h1>
          </Link>
          <div className="flex items-center gap-1.5 rounded-full bg-muted/50 px-3 py-1.5">
            <p className="text-xs text-foreground/60">{t.explorer.bestFee}:</p>
            <p className="text-sm">
              {isLoadingFee && <Skeleton className="h-4 w-10" />}
              {!isLoadingFee && recommendedFee && (
                <span>
                  <span className="font-medium text-foreground">
                    {recommendedFee.halfHourFee}
                  </span>
                  <span className="ml-0.5 text-xs text-foreground/80">sat/vB</span>
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <BitcoinSearch className="w-full t:min-w-90" />
        </div>
      </div>
    </aside>
  );
}
