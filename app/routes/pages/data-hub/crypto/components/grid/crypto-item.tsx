/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { memo, useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';

import { Currency, Language } from '~/common/config';
import { Exchange } from '~/common/constants';
import FillStar from '~/components/motion/icons/fill-star';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { useCryptoTickersStore } from '~/hooks/use-tickers/stores/use-crypto-tickers-store';
import type { CryptoTickerByMarket } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import { useCryptoListStore } from '~/stores/use-crypto-list-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import { collectMarketKeysForSymbolRow, getTickers } from '../../utils/select-ticker';
import MainTicker from './main-ticker';
import SideTicker from './side-ticker';

interface CryptoItemProps {
  crypto: CryptoAsset;
  className?: string;
  exchanges: Exchange[];
  isBookmarked?: boolean;
  toggleBookmark: (
    base: string,
    setter: (value: React.SetStateAction<boolean>) => void,
  ) => void;
}

export default function CryptoItem({
  crypto,
  className,
  exchanges,
  isBookmarked = false,
  toggleBookmark,
}: CryptoItemProps) {
  const { t } = useCryptoLoaderData();
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const symbolDecimals = useCryptoTickersStore((s) => s.decimalsMap[crypto.symbol]);
  const decimals = useMemo(() => {
    if (symbolDecimals) {
      if (currency === Currency.USD) return symbolDecimals.USD;
      if (currency === Currency.KRW) return symbolDecimals.KRW;
      return symbolDecimals.JPY;
    }
    return currency === Currency.USD ? 4 : 2;
  }, [symbolDecimals, currency]);

  const marketKeys = useMemo(
    () => collectMarketKeysForSymbolRow(exchanges, crypto.symbol, true),
    [exchanges, crypto.symbol],
  );

  const rowTickerSelector = useCallback(
    (s: { tickersByMarket: CryptoTickerByMarket }) =>
      marketKeys.map((k) => s.tickersByMarket[k]),
    [marketKeys],
  );
  const rowTickerSlots = useCryptoTickersStore(useShallow(rowTickerSelector));

  const tickerStore = useMemo(() => {
    const m: CryptoTickerByMarket = {};
    marketKeys.forEach((k, i) => {
      const tk = rowTickerSlots[i];
      if (tk) m[k] = tk;
    });
    return m;
  }, [marketKeys, rowTickerSlots]);

  const [fst, snd, thd, frt] = getTickers(
    exchanges,
    tickerStore,
    crypto.symbol,
    currency,
    true,
  );
  const [isFilled, setIsFilled] = useState(isBookmarked);
  const toggleIsFilled = useCallback((e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsFilled((prev) => !prev);
    toggleBookmark(crypto.symbol, setIsFilled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNavigate = useCallback(() => {
    const scrollTop = useRootScrollStore.getState().getScrollTop();
    const listStore = useCryptoListStore.getState();
    listStore.setListScroll(scrollTop);
    listStore.requestRestoreListScroll();
    listStore.flushListCache?.();
  }, []);

  return (
    <CryptoItemContent
      t={t}
      crypto={crypto}
      onNavigate={handleNavigate}
      className={className}
      language={language}
      currency={currency}
      decimals={decimals}
      isFilled={isFilled}
      toggleIsFilled={toggleIsFilled}
      fstExchange={fst?.exchange}
      fstBase={fst?.base}
      fstQuote={fst?.quote}
      fstDiff={(fst?.lastPrice ?? 0) - (fst?.prevPrice ?? fst?.lastPrice ?? 0)}
      fstLastPrice={fst?.lastPrice}
      fstLastPriceChange={fst?.lastPriceChange}
      fstLastPriceChangePercent={fst?.lastPriceChangePercent}
      sndExchange={snd?.exchange}
      sndBase={snd?.base}
      sndQuote={snd?.quote}
      sndDiff={(snd?.lastPrice ?? 0) - (snd?.prevPrice ?? snd?.lastPrice ?? 0)}
      sndLastPrice={snd?.lastPrice}
      thdExchange={thd?.exchange}
      thdBase={thd?.base}
      thdQuote={thd?.quote}
      thdDiff={(thd?.lastPrice ?? 0) - (thd?.prevPrice ?? thd?.lastPrice ?? 0)}
      thdLastPrice={thd?.lastPrice}
      frtExchange={frt?.exchange}
      frtBase={frt?.base}
      frtQuote={frt?.quote}
      frtDiff={(frt?.lastPrice ?? 0) - (frt?.prevPrice ?? frt?.lastPrice ?? 0)}
      frtLastPrice={frt?.lastPrice}
    />
  );
}

interface CryptoItemContentProps {
  t: ReturnType<typeof useCryptoLoaderData>['t'];
  crypto: CryptoAsset;
  onNavigate?: () => void;
  className?: string;
  language: Language;
  currency: Currency;
  decimals: number;
  isFilled?: boolean;
  toggleIsFilled?: (e: React.MouseEvent<HTMLElement>) => void;
  fstExchange?: string;
  fstBase?: string;
  fstQuote?: string;
  fstDiff?: number;
  fstLastPrice?: number;
  fstLastPriceChange?: number;
  fstLastPriceChangePercent?: number;
  fstVolume24h?: number;
  sndExchange?: string;
  sndBase?: string;
  sndQuote?: string;
  sndDiff?: number;
  sndLastPrice?: number;
  thdExchange?: string;
  thdBase?: string;
  thdQuote?: string;
  thdDiff?: number;
  thdLastPrice?: number;
  thdVolume24h?: number;
  frtExchange?: string;
  frtBase?: string;
  frtQuote?: string;
  frtDiff?: number;
  frtLastPrice?: number;
}

const CryptoItemContent = memo(function CryptoItemContent({
  t,
  crypto,
  onNavigate,
  className,
  language,
  currency,
  decimals,
  isFilled,
  toggleIsFilled,
  fstExchange,
  fstQuote,
  fstDiff,
  fstLastPrice,
  fstLastPriceChange,
  fstLastPriceChangePercent,
  sndExchange,
  sndBase,
  sndQuote,
  sndLastPrice,
  thdExchange,
  thdBase,
  thdQuote,
  thdLastPrice,
  frtExchange,
  frtBase,
  frtQuote,
  frtLastPrice,
}: CryptoItemContentProps) {
  const name =
    language === 'en'
      ? crypto.name || 'Unknown'
      : language === 'ko'
        ? crypto.nameI18n?.ko || crypto.name || 'Unknown'
        : crypto.nameI18n?.ja || crypto.name || 'Unknown';

  return (
    <Link to={{ pathname: `/data-hub/crypto/${crypto.symbol}` }} onClick={onNavigate}>
      <Button
        variant="outline"
        className={cn(
          'h-[120.83px] w-full flex-col items-start justify-start gap-0 rounded-xl shadow-sm shadow-border/70 @5xl:h-[124.83px] dark:shadow-none',
          'group relative overflow-hidden rounded-xl bg-muted/40 p-3.5 @5xl:p-4 dark:bg-muted/20',
          'transform border border-transparent transition-[translate,border-color,background-color,box-shadow] duration-150 dark:border-border/60',
          'hover:-translate-y-1 hover:border-border hover:bg-muted/20 hover:shadow-lg dark:shadow-none dark:hover:border-ring/50 dark:hover:bg-background',
          className,
        )}
      >
        <div className="w-full">
          {/* 즐겨찾기 */}
          <aside
            className={cn(
              'top-1 left-1 z-10 rounded-2xl p-0.75',
              'absolute transition-[opacity,background-color] duration-150',
              isFilled
                ? 'd:opacity-100'
                : 'd:bg-accent d:opacity-0 d:group-hover:opacity-100 d:dark:bg-accent/60',
            )}
            onClick={toggleIsFilled}
          >
            <FillStar
              className={cn(
                'size-2.5 text-accent-foreground/20 @5xl:size-3 dark:text-accent-foreground/40',
                {
                  'text-yellow-400/85! dark:text-yellow-500/90!': isFilled,
                },
              )}
              isFilled={isFilled}
            />
          </aside>
          {/* 이름&심볼, 가격 */}
          <div className="flex w-full items-start justify-between gap-1">
            {/* 이름&심볼 */}
            <div className="flex max-w-3/4 shrink items-center gap-2.5 overflow-hidden">
              {crypto.logoSvg ? (
                <SvgRenderer
                  svg={crypto.logoSvg}
                  className="size-8.5 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
                />
              ) : (
                <Avatar
                  src={crypto.logo.medium}
                  fallback={crypto.symbol.substring(0, 2)}
                  className="size-8.5! shrink-0"
                />
              )}
              <div className="shrink truncate text-left">
                <h3
                  className={cn('mb-0.5 truncate text-sm font-medium tracking-tight', {
                    'tracking-tighter':
                      language === Language.KO
                        ? name.length > 6 && name.length < 10
                        : name.length > 8 && name.length < 12,
                    'tracking-[-1px]':
                      language === Language.KO ? name.length >= 10 : name.length >= 12,
                  })}
                >
                  {name}
                </h3>
                <p className="text-xs text-muted-foreground">{crypto.symbol}</p>
              </div>
            </div>
            {/* 가격 */}
            <div className="shrink-0">
              {(fstLastPrice || crypto) && (
                <MainTicker
                  crypto={crypto}
                  exchange={fstExchange}
                  quote={fstQuote ?? Currency.USD}
                  decimals={decimals}
                  diff={fstDiff ?? 0}
                  lastPrice={fstLastPrice ?? crypto?.stats?.price ?? 0}
                  lastPriceChange={
                    fstLastPriceChange ?? crypto?.stats?.priceChange24h ?? 0
                  }
                  lastPriceChangePercent={
                    fstLastPriceChangePercent ?? crypto?.stats?.priceChangePct24h ?? 0
                  }
                />
              )}
            </div>
          </div>
          {/* 하단 */}
          <div className="mt-4 flex justify-between gap-1 overflow-hidden">
            {!sndLastPrice && !thdLastPrice && !frtLastPrice && (
              <p className="mt-1 w-full truncate text-center text-xs text-muted-foreground/30 dark:text-muted-foreground/20">
                {t.noAdditionalMarket}
              </p>
            )}
            {sndLastPrice && (
              <div>
                <SideTicker
                  language={language}
                  currency={currency}
                  exchange={sndExchange}
                  base={sndBase}
                  quote={sndQuote}
                  decimals={decimals}
                  lastPrice={sndLastPrice}
                  basePrice={fstLastPrice ?? crypto?.stats?.price ?? 0}
                  baseQuote={fstQuote ?? 'USDC'}
                />
              </div>
            )}
            {thdLastPrice && (
              <div>
                <SideTicker
                  language={language}
                  currency={currency}
                  exchange={thdExchange}
                  base={thdBase}
                  quote={thdQuote}
                  decimals={decimals}
                  lastPrice={thdLastPrice}
                  basePrice={fstLastPrice ?? crypto?.stats?.price ?? 0}
                  baseQuote={fstQuote ?? 'USDC'}
                />
              </div>
            )}
            {frtLastPrice && (
              <div>
                <SideTicker
                  language={language}
                  currency={currency}
                  exchange={frtExchange}
                  base={frtBase}
                  quote={frtQuote}
                  decimals={decimals}
                  lastPrice={frtLastPrice}
                  basePrice={fstLastPrice ?? crypto?.stats?.price ?? 0}
                  baseQuote={fstQuote ?? 'USDC'}
                />
              </div>
            )}
          </div>
        </div>
      </Button>
    </Link>
  );
});
