import { memo, useEffect } from 'react';
import { LuInfo } from 'react-icons/lu';

import type { CommonJson, CryptoJson } from '~/.server/locales/types';
import { Currency, Language } from '~/common/config';
import ForexAvatar from '~/components/ui/forex-avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useCurrency } from '~/hooks/use-currency';
import { useExchangeRate } from '~/hooks/use-exchange-rate';
import { useLanguage } from '~/hooks/use-language';
import useForexTickers from '~/hooks/use-tickers/use-forex-tickers';
import { cn } from '~/lib/utils';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import ForexMainTicker from './forex-main-ticker';
import ForexSideTicker from './forex-side-ticker';

interface ForexItemProps {
  className?: string;
}

export default function ForexItem({ className }: ForexItemProps) {
  const { rates } = useExchangeRate();
  const { t } = useCryptoLoaderData();
  const { tickers, crank } = useForexTickers({ initialRates: rates });
  const [language] = useLanguage();
  const [currency] = useCurrency();

  const fst =
    currency === Currency.KRW
      ? tickers['USD-KRW']
      : currency === Currency.JPY
        ? tickers['USD-JPY']
        : tickers['EUR-USD'];
  const snd =
    currency === Currency.KRW
      ? tickers['EUR-KRW']
      : currency === Currency.JPY
        ? tickers['EUR-JPY']
        : tickers['JPY-USD'];
  const thd =
    currency === Currency.KRW
      ? tickers['JPY-KRW']
      : currency === Currency.JPY
        ? tickers['KRW-JPY']
        : tickers['CNY-USD'];
  const frt =
    currency === Currency.KRW
      ? tickers['CNY-KRW']
      : currency === Currency.JPY
        ? tickers['CNY-JPY']
        : tickers['KRW-USD'];

  useEffect(() => {
    setTimeout(() => {
      crank?.();
    }, 15);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ForexItemContent
      t={t}
      className={className}
      language={language}
      currency={currency}
      fstExchange={fst?.exchange}
      fstBase={fst?.base}
      fstQuote={fst?.quote}
      fstDiff={(fst?.lastPrice ?? 0) - (fst?.prevPrice ?? fst?.lastPrice ?? 0)}
      fstLastPrice={fst?.lastPrice}
      fstLastPriceChange={fst?.lastPriceChange}
      fstLastPriceChangePercent={fst?.lastPriceChangePercent}
      fstVolume24h={fst?.volume24h}
      sndExchange={snd?.exchange}
      sndBase={snd?.base}
      sndQuote={snd?.quote}
      sndDiff={(snd?.lastPrice ?? 0) - (snd?.prevPrice ?? snd?.lastPrice ?? 0)}
      sndLastPrice={snd?.lastPrice}
      sndLastPriceChange={snd?.lastPriceChange}
      sndLastPriceChangePercent={snd?.lastPriceChangePercent}
      sndVolume24h={snd?.volume24h}
      thdExchange={thd?.exchange}
      thdBase={thd?.base}
      thdQuote={thd?.quote}
      thdDiff={(thd?.lastPrice ?? 0) - (thd?.prevPrice ?? thd?.lastPrice ?? 0)}
      thdLastPrice={thd?.lastPrice}
      thdLastPriceChange={thd?.lastPriceChange}
      thdLastPriceChangePercent={thd?.lastPriceChangePercent}
      thdVolume24h={thd?.volume24h}
      frtExchange={frt?.exchange}
      frtBase={frt?.base}
      frtQuote={frt?.quote}
      frtDiff={(frt?.lastPrice ?? 0) - (frt?.prevPrice ?? frt?.lastPrice ?? 0)}
      frtLastPrice={frt?.lastPrice}
      frtLastPriceChange={frt?.lastPriceChange}
      frtLastPriceChangePercent={frt?.lastPriceChangePercent}
      frtVolume24h={frt?.volume24h}
    />
  );
}

interface ForexItemContentProps {
  t: CommonJson & CryptoJson;
  className?: string;
  language: Language;
  currency: Currency;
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
  sndLastPriceChange?: number;
  sndLastPriceChangePercent?: number;
  sndVolume24h?: number;
  thdExchange?: string;
  thdBase?: string;
  thdQuote?: string;
  thdDiff?: number;
  thdLastPrice?: number;
  thdLastPriceChange?: number;
  thdLastPriceChangePercent?: number;
  thdVolume24h?: number;
  frtExchange?: string;
  frtBase?: string;
  frtQuote?: string;
  frtDiff?: number;
  frtLastPrice?: number;
  frtLastPriceChange?: number;
  frtLastPriceChangePercent?: number;
  frtVolume24h?: number;
}

const ForexItemContent = memo(function ForexItemContent({
  t,
  className,
  currency,
  fstBase,
  fstQuote,
  fstDiff,
  fstLastPrice,
  fstLastPriceChange,
  sndBase,
  sndQuote,
  sndLastPrice,
  sndLastPriceChange,
  thdBase,
  thdQuote,
  thdLastPrice,
  thdLastPriceChange,
  frtBase,
  frtQuote,
  frtLastPrice,
  frtLastPriceChange,
}: ForexItemContentProps) {
  return (
    <div
      className={cn(
        'flex h-[120.83px] w-full flex-col items-start justify-start gap-0 rounded-xl @5xl:h-[124.83px]',
        'overflow-hidden rounded-xl bg-muted/15 p-3.5 @5xl:p-4 dark:bg-muted/15',
        'transform border hover:bg-muted/15 dark:border-ring/30 dark:hover:bg-muted/15',
        className,
      )}
    >
      <div className="w-full">
        {/* 이름&심볼, 가격 */}
        <div className="flex w-full items-start justify-between">
          {/* 이름&심볼 */}
          <div className="flex max-w-3/4 items-center gap-2.5">
            <ForexAvatar base={fstBase} quote={fstQuote} className="size-8.5!" />
            <div className="shrink-1 truncate text-left">
              <h3 className="mb-[2px] flex items-center truncate text-sm font-medium tracking-tight">
                <span>{`${fstBase}/${fstQuote} ${t.words.forex}`}</span>
                <Tooltip>
                  <TooltipTrigger
                    render={(props) => (
                      <div className="p-1">
                        <LuInfo
                          className="size-2.5! text-muted-foreground/90"
                          {...props}
                        />
                      </div>
                    )}
                  />
                  <TooltipContent className="z-200">{t.words.source}: ICE</TooltipContent>
                </Tooltip>
              </h3>
              <p className="text-xs text-muted-foreground">{fstBase}</p>
            </div>
          </div>
          {/* 가격 */}
          <div className="shrink-0">
            {fstLastPrice && (
              <ForexMainTicker
                currency={currency}
                quote={fstQuote ?? Currency.USD}
                diff={fstDiff ?? 0}
                lastPrice={fstLastPrice ?? 0}
                lastPriceChange={fstLastPriceChange ?? 0}
              />
            )}
          </div>
        </div>
        {/* 하단 */}
        <div className="mt-2 flex justify-between gap-1 overflow-hidden">
          {!sndLastPrice && !thdLastPrice && !frtLastPrice && (
            <p className="mt-1 w-full truncate text-center text-xs text-muted-foreground/30 dark:text-muted-foreground/20">
              {t.noAdditionalMarket}
            </p>
          )}
          {sndLastPrice && (
            <div>
              <ForexSideTicker
                currency={currency}
                base={sndBase}
                quote={sndQuote}
                lastPrice={sndLastPrice}
                lastPriceChange={sndLastPriceChange}
              />
            </div>
          )}
          {thdLastPrice && (
            <div>
              <ForexSideTicker
                currency={currency}
                base={thdBase}
                quote={thdQuote}
                lastPrice={thdLastPrice}
                lastPriceChange={thdLastPriceChange}
              />
            </div>
          )}
          {frtLastPrice && (
            <div>
              <ForexSideTicker
                currency={currency}
                base={frtBase}
                quote={frtQuote}
                lastPrice={frtLastPrice}
                lastPriceChange={frtLastPriceChange}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
