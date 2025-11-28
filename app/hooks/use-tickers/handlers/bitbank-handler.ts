import Big from 'big.js';

import type { Language } from '~/common/config';
import { Exchange } from '~/common/constants';
import type { TickerWs, Toast, Translation, WaitFor } from '~/common/types';
import { toPair } from '~/lib/exchange';
import { debounce } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import type { BitbankWsTicker } from '../types/bitbank';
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

// * Bitbank WS 메시지 핸들러
export const handleBitbankMessage = (
  data: BitbankWsTicker,
  state: TickerStore,
  setter: (tickers: TickerStore) => void,
  delay: number,
  middleware?: (ticker: Ticker) => void,
) => {
  if (!data.room_name || !data.message) return;
  const [room, lBase, lQuote] = data.room_name.split('_');
  if (room !== 'ticker' || !lBase || !lQuote) return;
  const base = lBase.toUpperCase();
  const quote = lQuote.toUpperCase();
  const pair = toPair(base, quote);
  const prev = state[pair];
  if (!prev) return;
  const lastPrice = Big(data.message.data.last);
  const lastPriceChange = Big(data.message.data.last).minus(prev.openPrice || 0);
  const lastPriceChangePercent = prev.openPrice
    ? lastPriceChange.div(prev.openPrice).times(100).toNumber()
    : 0;
  const volume24h = Big(data.message.data.vol);
  const volumeQuote24h = volume24h.times(data.message.data.open);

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
      lastPrice: lastPrice.toNumber(),
      lastPriceChange: lastPriceChange.toNumber(),
      lastPriceChangePercent,
      volume24h: volume24h.toNumber(),
      volumeQuote24h: volumeQuote24h.toNumber(),
      time: data.message.data.timestamp,
    },
    setter,
    delay,
    middleware,
  )();
};

// * Bitbank 초기 티커 세터
export const initBitbankTickers = (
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

// * Bitbank WS initializer
export const initBitbankWs = () => {
  // NOTE: Bitbank는 40 응답 이후에 구독 요청 진행
  return (ws) => {
    ws.send('40');
  };
};

// * Bitbank Connect
export const connectBitbank = debounce(
  (ws: TickerWs, toast: Toast, waitFor: WaitFor, t: Translation, language: Language) => {
    ws.connect();
    toast.promise(
      waitFor({ target: 'open', timeoutMs: CONNECT_TIMEOUT }),
      connectWsToastMessage(t, language, Exchange.BITBANK, ws.status),
    );
  },
  5_000,
  true,
);

// * Bitbank Close
export const closeBitbank = debounce(
  (ws: TickerWs, toast: Toast, t: Translation, language: Language) => {
    ws.close();
    toast.add(closeWsToastMessage(t, language, Exchange.BITBANK));
  },
  500,
  true,
);
