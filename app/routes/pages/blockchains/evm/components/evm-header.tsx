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

import { useEvmBestFee } from '../../explorer/hooks/use-evm-best-fee';
import type { ClientEvmBlock } from '../../types/explorer';
import useEvmLayoutLoaderData from '../hooks/use-evm-layout-loader-data';
import EvmSearch from './evm-search';

export default function EvmHeader() {
  const { t, network, evmBlocks: promiseEvmBlocks } = useEvmLayoutLoaderData();
  const [evmBlocks, setEvmBlocks] = useState<ClientEvmBlock[] | null>(null);
  const [isLoadingBlocks, setIsLoadingBlocks] = useState(true);

  useEffect(() => {
    if (promiseEvmBlocks && promiseEvmBlocks instanceof Promise && isLoadingBlocks) {
      promiseEvmBlocks
        .then((data) => {
          if (data.items) {
            setEvmBlocks(data.items.filter((block) => !!block && block.number));
            setIsLoadingBlocks(false);
          }
        })
        .catch((error) => {
          console.error(error);
          setIsLoadingBlocks(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ? Debug
  useEffect(() => {
    // console.log('evmBlocks', evmBlocks);
  }, [evmBlocks]);

  const bestFee = useEvmBestFee(evmBlocks, {
    maxBlocks: 10,
  });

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
            to={{ pathname: `/blockchains/explorer/${network}` }}
            className="flex items-center gap-1"
          >
            <NetworkIcon
              network={network}
              className={cn(
                `size-4 shrink-0 text-${network === 'base' ? 'base-net' : network} @xl:size-6`,
              )}
            />
            <h1 className="text-base font-semibold @xl:text-lg">
              <span
                className={cn(
                  `text-${network === 'base' ? 'base-net' : network} dark:text-${network === 'base' ? 'base-net' : network}/90`,
                )}
              >
                {t.networks[network]}
              </span>
              <span className="ml-1 text-foreground/60">{t.navigation.explorer}</span>
            </h1>
          </Link>
          <div className="flex items-center gap-1.5 rounded-full bg-muted/50 px-3 py-1.5">
            <p className="hidden text-xs text-foreground/60 @3xl:block">
              {t.explorer.bestFee}:
            </p>
            <p className="text-sm">
              {isLoadingBlocks && !bestFee && <Skeleton className="h-4 w-10" />}
              {!isLoadingBlocks && bestFee && (
                <span>
                  <span className="font-medium text-foreground">
                    {toComma(bestFee.maxFeePerGasGwei, 4, 4)}
                  </span>
                  <span className="ml-0.5 text-xs text-foreground/80">Gwei</span>
                </span>
              )}
            </p>
            <Separator orientation="vertical" className="mx-1 h-4" />
            <p className="hidden text-xs text-foreground/60 @3xl:block">ETH:</p>
            <p className="text-sm">
              {isLoadingBlocks && <Skeleton className="h-4 w-10" />}
              {!isLoadingBlocks && (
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
                    {toComma(calcFiat(1, currency, 'ETH'))}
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
          <EvmSearch className="w-full @2xl:min-w-70 @4xl:min-w-90" />
        </div>
      </div>
    </aside>
  );
}
