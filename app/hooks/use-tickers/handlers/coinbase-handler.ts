import Big from 'big.js';

import type { Language } from '~/common/config';
import { Exchange } from '~/common/constants';
import type { TickerWs, Toast, Translation, WaitFor } from '~/common/types';
import { parseMarket, toPair } from '~/lib/exchange';
import { debounce } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import type { CoinbaseWsTicker } from '../types/coinbase';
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

// * Coinbase WS 메시지 핸들러
export const handleCoinbaseMessage = (
  data: CoinbaseWsTicker,
  state: TickerStore,
  setter: (tickers: TickerStore) => void,
  delay: number,
  middleware?: (ticker: Ticker) => void,
) => {
  if (data.channel === 'ticker') {
    for (const event of data.events) {
      for (const ticker of event.tickers) {
        const [base, quote] = ticker.product_id.split('-');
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
            lastPrice: parseFloat(ticker.price),
            lastPriceChange: Big(ticker.price).minus(prev.openPrice).toNumber(),
            lastPriceChangePercent: parseFloat(ticker.price_percent_chg_24_h),
            volume24h: parseFloat(ticker.volume_24_h),
            volumeQuote24h: Big(ticker.volume_24_h).times(prev.openPrice).toNumber(),
            time: new Date(data.timestamp).getTime(),
          },
          setter,
          delay,
          middleware,
        )();
      }
    }
  }
};

// * Coinbase 초기 티커 세터
export const initCoinbaseTickers = (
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

// * Coinbase WS initializer
export const initCoinbaseWs = (initialTickers: ClientTicker[]) => {
  const product_ids = initialTickers
    .map((t) => t.market)
    .map((m) => {
      const { base, quote } = parseMarket(m);
      return `${base}-${quote}`;
    });

  return (ws: WebSocket) => {
    ws.send(
      JSON.stringify({
        type: 'subscribe',
        channel: 'ticker',
        product_ids,
      }),
    );
  };
};

// * Coinbase Connect
export const connectCoinbase = debounce(
  (ws: TickerWs, toast: Toast, waitFor: WaitFor, t: Translation, language: Language) => {
    ws.connect();
    toast.promise(
      waitFor({ target: 'open', timeoutMs: CONNECT_TIMEOUT }),
      connectWsToastMessage(t, language, Exchange.COINBASE, ws.status),
    );
  },
  5_000,
  true,
);

// * Coinbase Close
export const closeCoinbase = debounce(
  (ws: TickerWs, toast: Toast, t: Translation, language: Language) => {
    ws.close();
    toast.add(closeWsToastMessage(t, language, Exchange.COINBASE));
  },
  500,
  true,
);
