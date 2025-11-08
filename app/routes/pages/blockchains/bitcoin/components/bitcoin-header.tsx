import type { FeesRecommended } from '@mempool/mempool.js/lib/interfaces/bitcoin/fees';
import { useEffect, useState } from 'react';

import { Currency, Language } from '~/common/config';
import { Link } from '~/components/ui/link';
import NetworkIcon from '~/components/ui/network-icon';
import { Separator } from '~/components/ui/separator';
import { Skeleton } from '~/components/ui/skeleton';
import useCalcFiat from '~/hooks/use-calc-fiat';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { useScrollY } from '~/hooks/use-scroll';
import { cn, toComma } from '~/lib/utils';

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

  // 가격
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const calcFiat = useCalcFiat();

  const scrollY = useScrollY();

  return (
    <aside
      className={cn(
        'sticky top-[var(--header-m-h)] z-10 t:top-[var(--header-t-h)] d:top-[var(--header-d-h)]',
        '@container bg-background/95 px-4 py-2 transition-[border-bottom] duration-75 t:py-3 d:bg-background d:shadow-none dark:shadow-none',
        { 'shadow-sm': scrollY > 12, 'd:border-b dark:border-b': scrollY > 12 },
      )}
    >
      <div className="flex w-full flex-col flex-wrap justify-between gap-2 @2xl:flex-row @2xl:items-center">
        <div className="flex items-center justify-between gap-4 @13xl:xl:justify-start">
          <Link
            to={{ pathname: '/blockchains/explorer/bitcoin' }}
            className="flex items-center gap-1"
          >
            <NetworkIcon
              network="bitcoin"
              className="size-4 shrink-0 text-bitcoin @xl:size-6"
            />
            <h1 className="text-base font-semibold @xl:text-lg">
              <span className="text-bitcoin dark:text-bitcoin/90">
                {t.networks.bitcoin}
              </span>
              <span className="ml-1 text-foreground/60">{t.navigation.explorer}</span>
            </h1>
          </Link>
          <div className="flex items-center gap-1.5 rounded-full bg-muted/50 px-3 py-1.5">
            <p className="hidden text-xs text-foreground/60 @3xl:block">
              {t.explorer.bestFee}:
            </p>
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
            <Separator orientation="vertical" className="mx-1 h-4" />
            <p className="hidden text-xs text-foreground/60 @3xl:block">BTC:</p>
            <p className="text-sm">
              {isLoadingFee && <Skeleton className="h-4 w-10" />}
              {!isLoadingFee && recommendedFee && (
                <span>
                  {currency === Currency.USD && (
                    <span className="mr-0.5 text-xs text-foreground/80">$</span>
                  )}
                  {currency === Currency.KRW && language !== Language.KO && (
                    <span className="mr-0.5 text-xs text-foreground/80">₩</span>
                  )}
                  {currency === Currency.JPY && (
                    <span className="mr-0.5 text-xs text-foreground/80">¥</span>
                  )}
                  <span className="font-medium tracking-tight text-foreground">
                    {toComma(calcFiat(1, currency, 'BTC'))}
                  </span>
                  {currency === Currency.KRW && language === Language.KO && (
                    <span className="ml-0.5 text-xs text-foreground/80">원</span>
                  )}
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <BitcoinSearch className="w-full @2xl:min-w-70 @4xl:min-w-90" />
        </div>
      </div>
    </aside>
  );
}
