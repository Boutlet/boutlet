import Big from 'big.js';

import type { Language } from '~/common/config';
import { Exchange } from '~/common/constants';
import type { TickerWs, Toast, Translation, WaitFor } from '~/common/types';
import { parseMarket, toPair } from '~/lib/exchange';
import { debounce } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import type { BithumbWsTicker } from '../types/bithumb';
import type { Ticker, TickerStore } from '../types/types';
import { CONNECT_TIMEOUT } from '../use-direct-tickers';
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

// * Bithumb WS 메시지 핸들러
export const handleBithumbMessage = (
  data: BithumbWsTicker,
  state: TickerStore,
  setter: (tickers: TickerStore) => void,
  delay: number,
  middleware?: (ticker: Ticker) => void,
) => {
  if (data.type !== 'ticker') return;
  const [quote, base] = data.code.split('-');
  const pair = toPair(base, quote);
  const prev = state[pair];
  if (!prev) return;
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
      lastPrice: data.trade_price,
      lastPriceChange: data.signed_change_price,
      lastPriceChangePercent: data.signed_change_rate * 100,
      volume24h: data.acc_trade_volume_24h,
      volumeQuote24h: data.acc_trade_price_24h,
      time: data.timestamp,
    },
    setter,
    delay,
    middleware,
  )();
};

// * Bithumb 초기 티커 세터
export const initBithumbTickers = (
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

// * Bithumb WS initializer
export const initBithumbWs = (initialTickers: ClientTicker[]) => {
  const codes = initialTickers
    .map((t) => t.market)
    .map((m) => {
      const { base, quote } = parseMarket(m);
      return `${quote}-${base}`;
    });

  return (ws) => {
    ws.send(
      JSON.stringify([
        { ticket: crypto.randomUUID() },
        {
          type: 'ticker',
          codes,
        },
      ]),
    );
  };
};

// * Bithumb Connect
export const connectBithumb = debounce(
  (ws: TickerWs, toast: Toast, waitFor: WaitFor, t: Translation, language: Language) => {
    ws.connect();
    toast.promise(
      waitFor({ target: 'open', timeoutMs: CONNECT_TIMEOUT }),
      connectWsToastMessage(t, language, Exchange.BITHUMB, ws.status),
    );
  },
  5_000,
  true,
);

// * Bithumb Close
export const closeBithumb = debounce(
  (ws: TickerWs, toast: Toast, t: Translation, language: Language) => {
    ws.close();
    toast.add(closeWsToastMessage(t, language, Exchange.BITHUMB));
  },
  500,
  true,
);
