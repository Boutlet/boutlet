import { useEffect, useMemo, useState } from 'react';

import { Currency, Language } from '~/common/config';
import { Network } from '~/common/network';
import { Badge } from '~/components/ui/badge';
import Link from '~/components/ui/link';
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoadingBlocks(true);
    if (promiseEvmBlocks && promiseEvmBlocks instanceof Promise) {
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
  }, [promiseEvmBlocks]);

  const bestFee = useEvmBestFee(evmBlocks as any, {
    maxBlocks: 10,
  });

  // 가격
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const calcFiat = useCalcFiat();

  const scrollY = useScrollY();

  const networkColor = useMemo(() => {
    switch (network) {
      case Network.ETHEREUM:
        return 'text-ethereum';
      case Network.BASE:
        return 'text-base-net';
      case Network.GIWA_SEPOLIA:
        return 'text-giwa';
      default:
        return 'text-foreground';
    }
  }, [network]);

  return (
    <aside
      key={network}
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
              className={cn(`size-4 shrink-0 @xl:size-6`, networkColor, {
                'p-0.75': network === Network.GIWA_SEPOLIA,
              })}
            />
            <h1 className="text-sm font-semibold @xl:text-lg">
              <span
                className={cn(networkColor, {
                  'dark:text-base-net/90': network === 'base',
                })}
              >
                {t.networks[network]}
              </span>
              <span className="ml-1 text-foreground/60">{t.navigation.explorer}</span>
              {network === Network.GIWA_SEPOLIA && (
                <Badge variant="outline" className="relative bottom-px ml-1">
                  Testnet
                </Badge>
              )}
            </h1>
          </Link>
          <div className="flex items-center gap-1.5 rounded-full bg-muted/50 px-3 py-1.5">
            <p className="hidden text-xs text-foreground/60 @3xl:block">
              {t.explorer.bestFee}:
            </p>
            <p className="text-sm">
              {isLoadingBlocks && !bestFee && <Skeleton className="h-5 w-11" />}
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
              {isLoadingBlocks && <Skeleton className="h-5 w-11" />}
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
