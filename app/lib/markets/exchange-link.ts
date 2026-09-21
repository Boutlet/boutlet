import { normalizeMarketSymbol } from './queries';
import type { MarketLiveTicker } from './ticker-stream';

type ExchangeMarket = Pick<MarketLiveTicker, 'exchange' | 'type' | 'base' | 'quote'>;

/** Link only to a known spot market supplied by the selected venue's ticker. */
export function getMarketExchangeUrl(ticker: ExchangeMarket | null | undefined) {
  if (!ticker || ticker.type !== 'spot') return null;
  const base = normalizeMarketSymbol(ticker.base);
  const quote = normalizeMarketSymbol(ticker.quote);
  if (!base || !quote) return null;

  switch (ticker.exchange) {
    case 'coinbase':
      return `https://www.coinbase.com/advanced-trade/spot/${base}-${quote}`;
    case 'binance':
      return `https://www.binance.com/en/trade/${base}_${quote}?type=spot`;
    case 'upbit':
      return `https://upbit.com/exchange?code=CRIX.UPBIT.${quote}-${base}`;
    case 'bithumb':
      return `https://www.bithumb.com/react/trade/order/${base}-${quote}`;
    case 'kraken':
      return `https://pro.kraken.com/app/trade/${base}-${quote}`;
    case 'okx':
      return `https://www.okx.com/trade-spot/${base}-${quote}`;
    case 'bitbank':
      return `https://app.bitbank.cc/trade/${base.toLowerCase()}_${quote.toLowerCase()}`;
    default:
      return null;
  }
}
