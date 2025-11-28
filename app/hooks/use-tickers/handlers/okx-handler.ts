import Big from 'big.js';

import type { Language } from '~/common/config';
import { Exchange } from '~/common/constants';
import type { TickerWs, Toast, Translation, WaitFor } from '~/common/types';
import { debounce } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import type { OkxWsTickerMessage } from '../types/okx';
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

// * OKX WS 메시지 핸들러
export const handleOkxMessage = (
  data: OkxWsTickerMessage,
  state: TickerStore,
  setter: (tickers: TickerStore) => void,
  delay: number,
  middleware?: (ticker: Ticker) => void,
) => {
  if (data.arg.channel !== 'tickers' || !data.data || !Array.isArray(data.data)) return;
  for (const item of data.data) {
    const pair = data.arg.instId;
    const prev = state[pair];
    if (!prev) return;
    const openPrice = parseFloat(item.sodUtc0);
    const lastPrice = Big(item.last);
    const lastPriceChange = lastPrice.minus(openPrice);
    const lastPriceChangePercent =
      openPrice === 0 ? 0 : lastPriceChange.div(openPrice).times(100).toNumber();
    const volume24h = parseFloat(item.vol24h);
    throttleSetTicker(
      {
        market: prev.market,
        exchange: prev.exchange,
        type: prev.type,
        pair,
        base: prev.base,
        quote: prev.quote,
        openPrice: parseFloat(item.sodUtc0),
        prevPrice: prev.lastPrice,
        lastPrice: lastPrice.toNumber(),
        lastPriceChange: lastPriceChange.toNumber(),
        lastPriceChangePercent,
        volume24h,
        volumeQuote24h: parseFloat(item.volCcy24h),
        time: parseInt(item.ts),
      },
      setter,
      delay,
      middleware,
    )();
  }
};

// * OKX 초기 티커 세터
export const initOkxTickers = (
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

// * OKX WS initializer
export const initOkxWs = (initialTickers: ClientTicker[]) => {
  const instIds = initialTickers.map((t) => t.pair);

  return (ws: WebSocket) => {
    ws.send(
      JSON.stringify({
        op: 'subscribe',
        args: instIds.map((id) => ({ channel: 'tickers', instId: id })),
      }),
    );
  };
};

// * OKX Connect
export const connectOkx = debounce(
  (ws: TickerWs, toast: Toast, waitFor: WaitFor, t: Translation, language: Language) => {
    ws.connect();
    toast.promise(
      waitFor({ target: 'open', timeoutMs: CONNECT_TIMEOUT }),
      connectWsToastMessage(t, language, Exchange.OKX, ws.status),
    );
  },
  5_000,
  true,
);

// * OKX Close
export const closeOkx = debounce(
  (ws: TickerWs, toast: Toast, t: Translation, language: Language) => {
    ws.close();
    toast.add(closeWsToastMessage(t, language, Exchange.OKX));
  },
  500,
  true,
);
