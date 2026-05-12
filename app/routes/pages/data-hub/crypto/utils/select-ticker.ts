import type { Currency } from '~/common/config';
import { Exchange } from '~/common/constants';
import type {
  CryptoTicker,
  CryptoTickerByMarket,
} from '~/hooks/use-tickers/types/crypto-tickers.types';
import { toMarket } from '~/lib/exchange';

const ROW_QUOTE_CANDIDATES = ['USD', 'USDC', 'USDT', 'KRW', 'JPY', 'DAI'] as const;

/** 그리드/상세에서 `selectTicker`가 참조할 수 있는 market 키 상한(구독 범위 축소용). */
export function collectMarketKeysForSymbolRow(
  exchanges: Exchange[],
  symbol: string,
  includeAdditionalExchanges: boolean,
): string[] {
  const keys = new Set<string>();
  const list = [...exchanges];
  if (includeAdditionalExchanges) {
    for (const ex of Object.values(Exchange)) {
      if (!list.includes(ex)) list.push(ex);
    }
  }
  for (const ex of list) {
    for (const q of ROW_QUOTE_CANDIDATES) {
      keys.add(toMarket(ex, symbol, q).market);
    }
  }
  return Array.from(keys).sort();
}

export const selectTicker = (
  exchange: Exchange,
  store: CryptoTickerByMarket,
  symbol: string,
  currency: Currency,
) => {
  if (!exchange || !store) return undefined;
  if (currency === 'USD') {
    // 통화 USD일 때 우선순위
    switch (exchange) {
      case Exchange.COINBASE:
      case Exchange.KRAKEN:
        return (
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'KRW').market] ??
          store[toMarket(exchange, symbol, 'JPY').market]
        );
      case Exchange.UPBIT:
      case Exchange.BITHUMB:
        return (
          store[toMarket(exchange, symbol, 'KRW').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'JPY').market]
        );
      default:
        return (
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'KRW').market] ??
          store[toMarket(exchange, symbol, 'JPY').market]
        );
    }
  } else if (currency === 'KRW') {
    // 통화 KRW일 때 우선순위
    switch (exchange) {
      case Exchange.COINBASE:
      case Exchange.KRAKEN:
        return (
          store[toMarket(exchange, symbol, 'KRW').market] ??
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'JPY').market]
        );
      case Exchange.BITBANK:
      case Exchange.COINCHECK:
        return (
          store[toMarket(exchange, symbol, 'JPY').market] ??
          store[toMarket(exchange, symbol, 'DAI').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'KRW').market]
        );
      default:
        return (
          store[toMarket(exchange, symbol, 'KRW').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'JPY').market]
        );
    }
  } else {
    // 통화 JPY일 때 우선순위
    switch (exchange) {
      case Exchange.BITBANK:
      case Exchange.COINCHECK:
        return (
          store[toMarket(exchange, symbol, 'JPY').market] ??
          store[toMarket(exchange, symbol, 'DAI').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'KRW').market]
        );
      case Exchange.COINBASE:
      case Exchange.KRAKEN:
        return (
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'JPY').market] ??
          store[toMarket(exchange, symbol, 'KRW').market]
        );
      case Exchange.UPBIT:
      case Exchange.BITHUMB:
        return (
          store[toMarket(exchange, symbol, 'KRW').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'JPY').market]
        );
      default:
        return (
          store[toMarket(exchange, symbol, 'JPY').market] ??
          store[toMarket(exchange, symbol, 'USDT').market] ??
          store[toMarket(exchange, symbol, 'USDC').market] ??
          store[toMarket(exchange, symbol, 'USD').market] ??
          store[toMarket(exchange, symbol, 'KRW').market]
        );
    }
  }
};

export const getTickers = (
  exchanges: Exchange[],
  store: CryptoTickerByMarket,
  symbol: string,
  currency: Currency,
  canSelectAdditional?: boolean,
) => {
  const tickers: CryptoTicker[] = [];
  for (const ex of exchanges) {
    const ticker = selectTicker(ex, store, symbol, currency);
    if (ticker) {
      tickers.push(ticker);
    }
  }
  if (canSelectAdditional) {
    for (const ex of Object.values(Exchange)) {
      if (tickers.find((t) => t.exchange === ex)) continue;
      const ticker = selectTicker(ex, store, symbol, currency);
      if (ticker) {
        tickers.push(ticker);
      }
    }
  }
  return tickers;
};
