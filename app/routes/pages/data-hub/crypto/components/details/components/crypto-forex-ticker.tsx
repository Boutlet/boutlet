import { memo, useEffect, useMemo, useRef } from 'react';
import { LuInfo } from 'react-icons/lu';

import { Currency } from '~/common/config';
import { AssetTag, MIN } from '~/common/constants';
import QuoteAutoDecimalsValue from '~/components/elements/markets/quote-auto-decimals-value';
import DiffValue from '~/components/ui/diff-value';
import ForexAvatar from '~/components/ui/forex-avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useCurrency } from '~/hooks/use-currency';
import { useExchangeRate } from '~/hooks/use-exchange-rate';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import useForexTickers from '~/hooks/use-tickers/use-forex-tickers';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  crypto: CryptoAsset;
  baseTicker: CryptoTicker;
}

export default memo(function CryptoForexTicker({ crypto, baseTicker }: Props) {
  const { t } = useCryptoLoaderData();
  const { rates, crank } = useExchangeRate();
  const { tickers } = useForexTickers({ initialRates: rates });
  const [currency] = useCurrency();
  const forexTicker = useMemo(() => {
    switch (currency) {
      case Currency.KRW: {
        if (crypto.tags.includes(AssetTag.EUR_STABLE)) {
          return tickers['EUR-KRW'];
        }
        return tickers['USD-KRW'];
      }
      case Currency.JPY: {
        if (crypto.tags.includes(AssetTag.EUR_STABLE)) {
          return tickers['EUR-JPY'];
        }
        return tickers['USD-JPY'];
      }
      case Currency.USD: {
        if (crypto.tags.includes(AssetTag.EUR_STABLE)) {
          return tickers['EUR-USD'];
        }
        return null;
      }
      default: {
        return null;
      }
    }
  }, [crypto, currency, tickers]);

  const timeId = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (timeId.current) clearTimeout(timeId.current);
    timeId.current = setInterval(() => {
      crank();
    }, 1 * MIN);
    return () => {
      if (timeId.current) clearInterval(timeId.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!forexTicker) return null;
  return (
    <div className="flex items-center justify-between">
      {/* 스테이블코인 전용 환율 티커 */}
      <div className="flex items-center gap-1.5 pl-1 @lg:gap-2">
        <ForexAvatar base={forexTicker.base} quote={forexTicker.quote} size="xs" />
        <div className="shrink truncate text-left">
          <h3 className="flex items-center truncate text-xs font-medium tracking-tight text-foreground/80 @lg:text-sm">
            <span>{`${forexTicker.base}/${forexTicker.quote} ${t.words.forex}`}</span>
            <Tooltip>
              <TooltipTrigger
                render={(props) => (
                  <div className="p-1">
                    <LuInfo className="size-2.5! text-muted-foreground/90" {...props} />
                  </div>
                )}
              />
              <TooltipContent className="z-200">{t.words.source}: ICE</TooltipContent>
            </Tooltip>
          </h3>
        </div>
      </div>
      <div className="flex flex-col items-end">
        <div className="flex flex-col items-end gap-0.75">
          <QuoteAutoDecimalsValue
            className="block truncate text-[14px] leading-3.5 font-medium text-foreground"
            symbolClassName="text-[12px] leading-[12px]"
            value={forexTicker.lastPrice}
            quote={forexTicker.quote}
            decimals={4}
          />
          {currency === Currency.KRW && (
            <DiffValue
              className="text-[9px] leading-2.25 text-foreground/60 @lg:text-[11px] @lg:leading-2.75"
              symbolClassName="text-[8px] @lg:text-[8px]"
              value={forexTicker.lastPrice}
              quote={forexTicker.quote}
              baseValue={baseTicker.lastPrice}
              baseQuote={baseTicker.quote}
            />
          )}
        </div>
      </div>
    </div>
  );
});
