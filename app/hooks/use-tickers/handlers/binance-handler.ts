import Big from 'big.js';
import type { RefObject } from 'react';

import type { Language } from '~/common/config';
import { Exchange, MIN } from '~/common/constants';
import type { TickerWs, Toast, Translation, WaitFor } from '~/common/types';
import { toPair } from '~/lib/exchange';
import { debounce } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import type { BinanceWsTicker } from '../types/binance';
import type { Ticker, TickerStore } from '../types/types';
import { CONNECT_TIMEOUT } from '../use-direct-tickers';
import { parseBinanceSymbol } from '../utils/binance-utils';
import { closeWsToastMessage, connectWsToastMessage } from '../utils/toast-messages';

let timeoutId: NodeJS.Timeout | null = null;
let tickerStore: TickerStore = {};

// 쓰로틀 세터
const throttleSetTicker = (
  ticker: Ticker,
  setter: (tickers: TickerStore) => void,
  delay: number,
  middleware?: (ticker: Ticker) => void,
) => {
  return () => {
    if (middleware) middleware(ticker);
    tickerStore[ticker.pair] = ticker;
    if (!timeoutId) {
      timeoutId = setTimeout(() => {
        setter(tickerStore);
        timeoutId = null;
        tickerStore = {};
      }, delay);
    }
  };
};

// * Binance WS 메시지 핸들러
export const handleBinanceMessage = (
  data: BinanceWsTicker[],
  state: TickerStore,
  setter: (tickers: TickerStore) => void,
  delay: number,
  middleware?: (ticker: Ticker) => void,
) => {
  if (Array.isArray(data)) {
    for (const item of data) {
      if (item.e !== '24hrTicker') continue;
      const [base, quote] = parseBinanceSymbol(item.s);
      if (!base || !quote) continue;
      const pair = toPair(base, quote);
      const prev = state[pair];
      if (!prev) continue;
      throttleSetTicker(
        {
          market: prev.market,
          exchange: prev.exchange,
          type: prev.type,
          pair,
          base,
          quote,
          openPrice: prev.openPrice,
          prevPrice: prev.lastPrice,
          lastPrice: parseFloat(item.c),
          lastPriceChange: parseFloat(item.p),
          lastPriceChangePercent: parseFloat(item.P),
          volume24h: parseFloat(item.v),
          volumeQuote24h: parseFloat(item.q),
          time: item.E,
        },
        setter,
        delay,
        middleware,
      )();
    }
  }
};

// * Binance 초기 티커 세터
export const initBinanceTickers = (
  initialTickers: ClientTicker[],
  setter: (tickers: TickerStore) => void,
) => {
  setter(
    initialTickers
      .map((t) => ({
        market: t.market,
        exchange: t.exchange,
        type: t.type,
        pair: t.pair,
        base: t.base,
        quote: t.quote,
        openPrice: Big(t.lastPrice || 0)
          .minus(t.lastPriceChange ?? 0)
          .toNumber(),
        lastPrice: t.lastPrice,
        lastPriceChange: t.lastPriceChange,
        lastPriceChangePercent: t.lastPriceChangePercent,
        volume24h: t.volume24h,
        volumeQuote24h: t.volumeQuote24h,
        time: t.time ? new Date(t.time).getTime() : Date.now(),
      }))
      .reduce((acc, tk) => ({ ...acc, [tk.pair]: tk }), {}),
  );
};

// * Binance WS initializer
export const initBinanceWs = (pongTimeoutRef: RefObject<number>) => {
  return (ws: WebSocket) => {
    if (pongTimeoutRef.current) {
      clearTimeout(pongTimeoutRef.current);
      pongTimeoutRef.current = null;
    }
    // 3분마다 ping
    pongTimeoutRef.current = window.setInterval(() => {
      ws.send(JSON.stringify({ method: 'PING' }));
    }, 1 * MIN);
  };
};

// * Binance Connect
export const connectBinance = debounce(
  (ws: TickerWs, toast: Toast, waitFor: WaitFor, t: Translation, language: Language) => {
    ws.connect();
    toast.promise(
      waitFor({ target: 'open', timeoutMs: CONNECT_TIMEOUT }),
      connectWsToastMessage(t, language, Exchange.BINANCE, ws.status),
    );
  },
  5_000,
  true,
);

// * Binance Close
export const closeBinance = debounce(
  (ws: TickerWs, toast: Toast, t: Translation, language: Language) => {
    ws.close();
    toast.add(closeWsToastMessage(t, language, Exchange.BINANCE));
  },
  500,
  true,
);
