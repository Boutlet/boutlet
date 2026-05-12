/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useEffect, useMemo, useRef, useState } from 'react';
import { IoIosSwap } from 'react-icons/io';

import { Currency, Language } from '~/common/config';
import QuoteAutoDecimalsValue from '~/components/elements/markets/quote-auto-decimals-value';
import DiffValue from '~/components/ui/diff-value';
import { DragScroll } from '~/components/ui/drag-scroll';
import FiatDecimalsValue from '~/components/ui/fiat-decimals-value';
import NetworkIcon from '~/components/ui/network-icon';
import { Skeleton } from '~/components/ui/skeleton';
import { useCurrency } from '~/hooks/use-currency';
import useDexScreener from '~/hooks/use-dex/use-dex-screener';
import { useLanguage } from '~/hooks/use-language';
import { useCryptoTickersStore } from '~/hooks/use-tickers/stores/use-crypto-tickers-store';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import type { DexScreenerPair } from '~/lib/fetchers/dex-screener/types/dex-screener-search';
import { cn, interpolate, toComma } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  crypto: CryptoAsset;
  ticker: CryptoTicker;
}

export default function CryptoDexInfo({ crypto, ticker }: Props) {
  const { t } = useCryptoLoaderData();
  const [currency] = useCurrency();
  const [language] = useLanguage();
  const { isInitialized, pairs } = useDexScreener(crypto);
  const handleClick = (pair: DexScreenerPair) => {
    let url = '';
    switch (pair.dexId) {
      case 'uniswap':
        url = `https://app.uniswap.org/explore/pools/${pair.chainId}/${pair.pairAddress}`;
        break;
      case 'raydium':
        url = `https://raydium.io/swap/?inputMint=${pair.baseToken.address}&outputMint=${pair.quoteToken.address}`;
        break;
      case 'orca':
        url = `https://www.orca.so/pools/${pair.pairAddress}`;
        break;
      default:
        url = '';
    }
    if (url) {
      window.open(url, '_blank');
    }
  };

  return (
    <div className="h-[161.5px] rounded-xl bg-muted/50 px-3 py-4">
      {!isInitialized && (
        <div>
          <Skeleton className="mb-1.5 h-5 w-1/3 rounded-md" />
          <div className="flex gap-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <div className="h-[103.5px] w-[129.11px] rounded-xl border p-3" key={i}>
                <Skeleton className="mb-1.5 h-5 w-4/5 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      )}
      {isInitialized && pairs.length > 0 && (
        <div>
          <h3 className="mb-1.5 text-sm text-muted-foreground/90">
            {interpolate(t.details.dexCount, { n: toComma(pairs.length) })}
          </h3>
          <DragScroll showScrollbar={false} containerClassName="gap-1.5">
            {pairs.map((pair) => (
              <DexItem
                key={pair.pairAddress}
                currency={currency}
                language={language}
                pair={pair}
                ticker={ticker}
                onClick={() => handleClick(pair)}
              />
            ))}
          </DragScroll>
        </div>
      )}
      {isInitialized && pairs.length === 0 && (
        <div className="flex h-full items-center justify-center">
          <p className="text-sm text-muted-foreground/70">DEX 마켓이 없습니다.</p>
        </div>
      )}
    </div>
  );
}

interface DexItemProps {
  currency: string;
  language: string;
  pair: DexScreenerPair;
  ticker: CryptoTicker;
  onClick?: () => void;
}

const DexItem = ({ currency, language, pair, ticker, onClick }: DexItemProps) => {
  const [color, setColor] = useState('');
  const isMounted = useRef(false);
  const fadeTimeout = useRef<number | null>(null);
  const prevPrice = useRef<number>(parseFloat(pair.priceNative));
  const [diff, setDiff] = useState(0);
  useEffect(() => {
    const currentPrice = parseFloat(pair.priceNative);
    setDiff(currentPrice - prevPrice.current);
    prevPrice.current = currentPrice;
  }, [pair.priceNative]);

  useEffect(() => {
    if (isMounted && diff) {
      if (fadeTimeout.current) {
        window.clearTimeout(fadeTimeout.current);
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setColor(diff > 0 ? 'up' : 'down');
      fadeTimeout.current = window.setTimeout(() => {
        setColor('');
      }, 600);
    } else {
      setColor('');
    }
    isMounted.current = true;
  }, [diff]);

  const symbolDecimals = useCryptoTickersStore(
    (s) => s.decimalsMap[pair.baseToken.symbol],
  );
  const decimals = useMemo(() => {
    if (symbolDecimals) {
      if (currency === Currency.USD) return symbolDecimals.USD;
      if (currency === Currency.KRW) return symbolDecimals.KRW;
      return symbolDecimals.JPY;
    }
    return currency === Currency.USD ? 4 : 2;
  }, [symbolDecimals, currency]);

  return (
    <div
      className="cursor-pointer rounded-xl border bg-background p-3"
      onClick={onClick}
      role="button"
      tabIndex={0}
    >
      <div className="mb-2 flex items-center gap-1.25">
        <NetworkIcon
          network={pair.chainId.toLowerCase()}
          className="size-4 shrink-0 text-foreground/70"
        />
        <div className="flex items-center gap-1.25 text-xs font-bold text-foreground/70">
          <p>{pair.baseToken.symbol}</p>
          <IoIosSwap />
          <p>{pair.quoteToken.symbol}</p>
        </div>
      </div>
      <div className="flex flex-col items-end">
        <FiatDecimalsValue
          className={cn(
            'mb-2 block truncate text-[13px] leading-3.25 text-foreground/90 @lg:text-[16px] @lg:leading-4',
          )}
          valueClassName={cn('font-medium transition-colors duration-200 ease-out', {
            'text-positive/80': color === 'up',
            'text-negative/80': color === 'down',
          })}
          decimalsClassName={cn(
            'text-[11px] leading-2.75 font-medium transition-colors duration-200 ease-out @lg:text-[14px] @lg:leading-3.5',
            {
              'text-positive/80': color === 'up',
              'text-negative/80': color === 'down',
            },
          )}
          symbolClassName={cn(
            'pr-0.5 text-[10px] leading-2.5 @lg:text-[12px] @lg:leading-3',
            {
              'pr-0 pl-px': currency === Currency.KRW && language === Language.KO,
            },
          )}
          value={parseFloat(pair.priceNative)}
          quote={pair.quoteToken.symbol === 'WETH' ? 'ETH' : pair.quoteToken.symbol}
          decimals={decimals}
        />
        <QuoteAutoDecimalsValue
          className={cn(
            'mb-0.75 block truncate text-[10px] leading-2.5 font-medium text-foreground/60 @lg:text-[12px] @lg:leading-3',
          )}
          symbolClassName={cn('pr-0.5 text-[9px] @lg:text-[10px]')}
          value={parseFloat(pair.priceNative)}
          quote={pair.quoteToken.symbol}
          decimals={decimals}
        />
        <DiffValue
          className="text-[9px] leading-2.25 text-foreground/60 @lg:text-[11px] @lg:leading-2.75"
          symbolClassName="text-[8px] @lg:text-[8px]"
          value={parseFloat(pair.priceNative)}
          quote={pair.quoteToken.symbol === 'WETH' ? 'ETH' : pair.quoteToken.symbol}
          baseValue={ticker.lastPrice}
          baseQuote={ticker.quote}
        />
      </div>
    </div>
  );
};
