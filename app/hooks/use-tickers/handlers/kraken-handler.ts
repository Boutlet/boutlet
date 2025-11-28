import Big from 'big.js';

import type { Language } from '~/common/config';
import { Exchange } from '~/common/constants';
import type { TickerWs, Toast, Translation, WaitFor } from '~/common/types';
import { toPair } from '~/lib/exchange';
import { debounce } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import type { KrakenTickerMsg } from '../types/kraken';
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

// * Kraken WS 메시지 핸들러
export const handleKrakenMessage = (
  data: KrakenTickerMsg,
  state: TickerStore,
  setter: (tickers: TickerStore) => void,
  delay: number,
  middleware?: (ticker: Ticker) => void,
) => {
  if (data.channel !== 'ticker') return;
  for (const item of data.data) {
    const [base, quote] = item.symbol.split('/');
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
        lastPrice: item.last,
        lastPriceChange: item.change,
        lastPriceChangePercent: item.change_pct,
        volume24h: item.volume,
        volumeQuote24h: Big(item.vwap).times(item.volume).toNumber(),
        time: new Date().getTime(),
      },
      setter,
      delay,
      middleware,
    )();
  }
};

// * Kraken 초기 티커 세터
export const initKrakenTickers = (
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
        prevPrice: t.lastPrice,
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

// * Kraken WS initializer
export const initKrakenWs = (initialTickers: ClientTicker[]) => {
  const symbol = initialTickers
    .map((t) => t.pair)
    .map((p) => {
      const pair = p.replace('-', '/');
      return pair;
    });

  return (ws: WebSocket) => {
    ws.send(
      JSON.stringify({
        method: 'subscribe',
        params: {
          channel: 'ticker',
          symbol,
          snapshot: true,
        },
      }),
    );
  };
};

// * Kraken Connect
export const connectKraken = debounce(
  (ws: TickerWs, toast: Toast, waitFor: WaitFor, t: Translation, language: Language) => {
    ws.connect();
    toast.promise(
      waitFor({ target: 'open', timeoutMs: CONNECT_TIMEOUT }),
      connectWsToastMessage(t, language, Exchange.KRAKEN, ws.status),
    );
  },
  5_000,
  true,
);

// * Kraken Close
export const closeKraken = debounce(
  (ws: TickerWs, toast: Toast, t: Translation, language: Language) => {
    ws.close();
    toast.add(closeWsToastMessage(t, language, Exchange.KRAKEN));
  },
  500,
  true,
);
