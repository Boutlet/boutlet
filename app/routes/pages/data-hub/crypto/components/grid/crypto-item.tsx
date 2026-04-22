/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { memo, useCallback, useMemo, useState } from 'react';

import { Currency, Language } from '~/common/config';
import { Exchange } from '~/common/constants';
import FillStar from '~/components/motion/icons/fill-star';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import type { TickerDataStore } from '~/hooks/use-tickers/types/types';
import { getPriceScale } from '~/lib/price-scale';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import { getTickers } from '../../utils/select-ticker';
import MainTicker from './main-ticker';
import SideTicker from './side-ticker';

interface CryptoItemProps {
  crypto: CryptoAsset;
  onClick?: (crypto: CryptoAsset) => void;
  className?: string;
  exchanges: Exchange[];
  tickerStore: TickerDataStore;
  isBookmarked?: boolean;
  toggleBookmark: (
    base: string,
    setter: (value: React.SetStateAction<boolean>) => void,
  ) => void;
}

export default function CryptoItem({
  crypto,
  onClick,
  className,
  exchanges,
  tickerStore,
  isBookmarked = false,
  toggleBookmark,
}: CryptoItemProps) {
  const { t } = useCryptoLoaderData();
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const [fst, snd, thd, frt] = getTickers(
    exchanges,
    tickerStore,
    crypto.asset.symbol,
    currency,
    true,
  );
  const priceScale = useMemo(() => {
    if (fst?.base && fst?.quote) {
      return getPriceScale(fst.base, fst.quote, crypto?.priceScale ?? 100);
    } else {
      return crypto?.priceScale ?? 100;
    }
  }, [fst, crypto]);
  const [isFilled, setIsFilled] = useState(isBookmarked);
  const toggleIsFilled = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setIsFilled((prev) => !prev);
    toggleBookmark(crypto.asset.symbol, setIsFilled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <CryptoItemContent
      t={t}
      crypto={crypto}
      onClick={onClick}
      className={className}
      language={language}
      currency={currency}
      priceScale={priceScale}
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
  onClick?: (crypto: CryptoAsset) => void;
  className?: string;
  language: Language;
  currency: Currency;
  priceScale: number;
  isFilled?: boolean;
  toggleIsFilled?: (e: React.MouseEvent<HTMLButtonElement>) => void;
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
  onClick,
  className,
  language,
  currency,
  priceScale,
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
      ? crypto.asset.name || 'Unknown'
      : language === 'ko'
        ? crypto.asset.nameKo || crypto.asset.name || 'Unknown'
        : crypto.asset.nameJa || crypto.asset.name || 'Unknown';

  return (
    <Button
      variant="outline"
      onClick={() => onClick?.(crypto)}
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
            'top-1 left-1 rounded-2xl p-0.75',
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
            {crypto.asset.avatarSvg ? (
              <SvgRenderer
                svg={crypto.asset.avatarSvg}
                className="size-8.5 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
              />
            ) : (
              <Avatar
                src={crypto.asset.avatar.medium}
                fallback={crypto.asset.symbol.substring(0, 2)}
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
              <p className="text-xs text-muted-foreground">{crypto.asset.symbol}</p>
            </div>
          </div>
          {/* 가격 */}
          <div className="shrink-0">
            {(fstLastPrice || crypto) && (
              <MainTicker
                crypto={crypto}
                exchange={fstExchange}
                quote={fstQuote ?? Currency.USD}
                priceScale={priceScale}
                diff={fstDiff ?? 0}
                lastPrice={fstLastPrice ?? crypto?.lastPrice ?? 0}
                lastPriceChange={fstLastPriceChange ?? crypto?.lastPriceChange ?? 0}
                lastPriceChangePercent={
                  fstLastPriceChangePercent ?? crypto?.lastPriceChangePercent ?? 0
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
                priceScale={priceScale}
                lastPrice={sndLastPrice}
                basePrice={fstLastPrice ?? crypto?.lastPrice ?? 0}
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
                priceScale={priceScale}
                lastPrice={thdLastPrice}
                basePrice={fstLastPrice ?? crypto?.lastPrice ?? 0}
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
                priceScale={priceScale}
                lastPrice={frtLastPrice}
                basePrice={fstLastPrice ?? crypto?.lastPrice ?? 0}
                baseQuote={fstQuote ?? 'USDC'}
              />
            </div>
          )}
        </div>
      </div>
    </Button>
  );
});
