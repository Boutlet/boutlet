// NOTE: 초기 티커 구독 버전으로 브라우저에서 직접 거래소 WS에 연결
/* eslint-disable react-hooks/exhaustive-deps */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Exchange } from '~/common/constants';
import { debounce } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import { useLanguage } from '../use-language';
import useRootLoaderData from '../use-root-loader-data';
import { useTickerSettings } from '../use-ticker-settings';
import { useToast } from '../use-toast';
import { useWaitForStatus } from '../use-wait-for-status';
import { useWebSocket } from '../use-websoket';
import {
  closeBinance,
  connectBinance,
  handleBinanceMessage,
  initBinanceTickers,
  initBinanceWs,
} from './handlers/binance-handler';
import {
  closeBitbank,
  connectBitbank,
  handleBitbankMessage,
  initBitbankTickers,
  initBitbankWs,
} from './handlers/bitbank-handler';
import {
  closeBithumb,
  connectBithumb,
  handleBithumbMessage,
  initBithumbTickers,
  initBithumbWs,
} from './handlers/bithumb-handler';
import {
  closeCoinbase,
  connectCoinbase,
  handleCoinbaseMessage,
  initCoinbaseTickers,
  initCoinbaseWs,
} from './handlers/coinbase-handler';
import {
  closeKraken,
  connectKraken,
  handleKrakenMessage,
  initKrakenTickers,
  initKrakenWs,
} from './handlers/kraken-handler';
import {
  closeOkx,
  connectOkx,
  handleOkxMessage,
  initOkxTickers,
  initOkxWs,
} from './handlers/okx-handler';
import {
  closeUpbit,
  connectUpbit,
  handleUpbitMessage,
  initUpbitTickers,
  initUpbitWs,
} from './handlers/upbit-handler';
import type { BinanceWsTicker } from './types/binance';
import type { BitbankWsTicker } from './types/bitbank';
import type { BithumbWsTicker } from './types/bithumb';
import type { CoinbaseWsTicker } from './types/coinbase';
import type { ExchangeSlot, ExchangeSlotStore, Ticker, TickerStore } from './types/types';
import type { UpbitWsTicker } from './types/upbit';
import { disconnectedWsToastMessage } from './utils/toast-messages';

export const MAX_SLOTS = 4; // 최대 거래소 슬롯 수
const THROTTLE_DELAY = 800; // WS 메시지 쓰로틀 딜레이 (ms)
export const CONNECT_TIMEOUT = 15_000; // WS 연결 토스트 타임아웃 (ms)

const COINBASE_WS_URL = 'wss://advanced-trade-ws.coinbase.com';
const BINANCE_WS_URL = 'wss://stream.binance.com:9443/ws';
const UPBIT_WS_URL = 'wss://api.upbit.com/websocket/v1';
const BITHUMB_WS_URL = 'wss://ws-api.bithumb.com/websocket/v1';
const KRAKEN_WS_URL = 'wss://ws.kraken.com/v2';
const OKX_WS_URL = 'wss://ws.okx.com:8443/ws/v5/public';
const BITBANK_WS_URL = 'wss://stream.bitbank.cc/socket.io/?EIO=4&transport=websocket';

const COMMON_WS_OPTIONS = {
  autoReconnect: true,
  maxRetries: Infinity,
  backoffInitialMs: 800,
  backoffMaxMs: 10_000,
};

export default function useDirectTickers() {
  const [tickerSettings, setTickerSettings] = useTickerSettings();
  const toast = useToast();
  const [language] = useLanguage();
  const { t } = useRootLoaderData();
  const [exchangeSlots, setExchangeSlots] = useState<ExchangeSlotStore>(
    tickerSettings.exchanges.reduce(
      (acc, ex, i) => ({ ...acc, [ex]: { slot: i + 1, status: 'idle' } }),
      {},
    ),
  );
  const handleSetExchangeSlots = useCallback(
    (exchange: Exchange, value: Partial<ExchangeSlot>) => {
      if (value.slot && (value.slot < 1 || value.slot > MAX_SLOTS)) {
        throw new Error(`Invalid slot number for ${exchange}: ${value.slot}`);
      }
      setExchangeSlots((prev) => {
        const prevExchange = prev[exchange];
        const existing = value.slot
          ? Object.entries(prev).find(([_, v]) => v.slot === value.slot)
          : null;
        return {
          ...prev,
          ...(existing && {
            [existing[0]]: { ...prev[existing[0]], slot: prevExchange.slot },
          }),
          [exchange]: { ...prevExchange, ...value },
        };
      });
    },
    [setExchangeSlots],
  );
  const [bookmarks, setBookmarks] = useState<string[]>(
    () => tickerSettings.bookmarks || [],
  );

  // * Coinbase Tickers
  const [coinbaseTickers, setCoinbaseTickers] = useState<TickerStore>({});
  const handleSetCoinbaseTickers = useCallback(
    (tickerStore: TickerStore) =>
      setCoinbaseTickers((prev) => ({ ...prev, ...tickerStore })),
    [setCoinbaseTickers],
  );
  // * Binance Tickers
  const [binanceTickers, setBinanceTickers] = useState<TickerStore>({});
  const handleSetBinanceTickers = useCallback(
    (tickerStore: TickerStore) =>
      setBinanceTickers((prev) => ({ ...prev, ...tickerStore })),
    [setBinanceTickers],
  );
  // * Upbit Tickers
  const [upbitTickers, setUpbitTickers] = useState<TickerStore>({});
  const handleSetUpbitTickers = useCallback(
    (tickerStore: TickerStore) =>
      setUpbitTickers((prev) => ({ ...prev, ...tickerStore })),
    [setUpbitTickers],
  );
  // * Bithumb Tickers
  const [bithumbTickers, setBithumbTickers] = useState<TickerStore>({});
  const handleSetBithumbTickers = useCallback(
    (tickerStore: TickerStore) =>
      setBithumbTickers((prev) => ({ ...prev, ...tickerStore })),
    [setBithumbTickers],
  );
  // * Kraken Tickers
  const [krakenTickers, setKrakenTickers] = useState<TickerStore>({});
  const handleSetKrakenTickers = useCallback(
    (tickerStore: TickerStore) =>
      setKrakenTickers((prev) => ({ ...prev, ...tickerStore })),
    [setKrakenTickers],
  );
  // * OKX Tickers
  const [okxTickers, setOkxTickers] = useState<TickerStore>({});
  const handleSetOkxTickers = useCallback(
    (tickerStore: TickerStore) => setOkxTickers((prev) => ({ ...prev, ...tickerStore })),
    [setOkxTickers],
  );
  // * Bitbank Tickers
  const [bitbankTickers, setBitbankTickers] = useState<TickerStore>({});
  const handleSetBitbankTickers = useCallback(
    (tickerStore: TickerStore) =>
      setBitbankTickers((prev) => ({ ...prev, ...tickerStore })),
    [setBitbankTickers],
  );

  // WS 초기화 함수 상태
  const [coinbaseInitialize, setCoinbaseInitialize] =
    useState<(ws: WebSocket) => void | null>(null);
  const [binanceInitialize, setBinanceInitialize] =
    useState<(ws: WebSocket) => void | null>(null);
  const [upbitInitialize, setUpbitInitialize] =
    useState<(ws: WebSocket) => void | null>(null);
  const [bithumbInitialize, setBithumbInitialize] =
    useState<(ws: WebSocket) => void | null>(null);
  const [krakenInitialize, setKrakenInitialize] =
    useState<(ws: WebSocket) => void | null>(null);
  const [okxInitialize, setOkxInitialize] =
    useState<(ws: WebSocket) => void | null>(null);
  const [bitbankInitialize, setBitbankInitialize] =
    useState<(ws: WebSocket) => void | null>(null);

  // 미들웨어 함수 상태
  const [coinbaseMiddleware, setCoinbaseMiddleware] =
    useState<(ticker: Ticker) => void | null>(null);
  const [binanceMiddleware, setBinanceMiddleware] =
    useState<(ticker: Ticker) => void | null>(null);
  const [upbitMiddleware, setUpbitMiddleware] =
    useState<(ticker: Ticker) => void | null>(null);
  const [bithumbMiddleware, setBithumbMiddleware] =
    useState<(ticker: Ticker) => void | null>(null);
  const [krakenMiddleware, setKrakenMiddleware] =
    useState<(ticker: Ticker) => void | null>(null);
  const [okxMiddleware, setOkxMiddleware] =
    useState<(ticker: Ticker) => void | null>(null);
  const [bitbankMiddleware, setBitbankMiddleware] =
    useState<(ticker: Ticker) => void | null>(null);

  // 미들웨어 설정 함수
  const setMiddleware = useCallback(
    (exchange: Exchange, middleware: (ticker: Ticker) => void, allReset?: boolean) => {
      if (allReset) {
        setCoinbaseMiddleware(() => null);
        setBinanceMiddleware(() => null);
        setUpbitMiddleware(() => null);
        setBithumbMiddleware(() => null);
        setKrakenMiddleware(() => null);
        setOkxMiddleware(() => null);
        setBitbankMiddleware(() => null);
      }
      switch (exchange) {
        case Exchange.COINBASE:
          setCoinbaseMiddleware(() => middleware);
          break;
        case Exchange.BINANCE:
          setBinanceMiddleware(() => middleware);
          break;
        case Exchange.UPBIT:
          setUpbitMiddleware(() => middleware);
          break;
        case Exchange.BITHUMB:
          setBithumbMiddleware(() => middleware);
          break;
        case Exchange.KRAKEN:
          setKrakenMiddleware(() => middleware);
          break;
        case Exchange.OKX:
          setOkxMiddleware(() => middleware);
          break;
        case Exchange.BITBANK:
          setBitbankMiddleware(() => middleware);
          break;
        default:
          break;
      }
    },
    [],
  );

  // * Coinbase WS
  const coinbase = useWebSocket<string | object, CoinbaseWsTicker>(COINBASE_WS_URL, {
    initialize: coinbaseInitialize,
    onMessage: (data) => {
      handleCoinbaseMessage(
        data,
        coinbaseTickers,
        handleSetCoinbaseTickers,
        THROTTLE_DELAY,
        coinbaseMiddleware,
      );
    },
    ...COMMON_WS_OPTIONS,
  });
  useEffect(() => {
    if (coinbase.status === 'open') {
      handleSetExchangeSlots(Exchange.COINBASE, { status: 'open' });
    } else if (coinbase.status === 'closed') {
      handleSetExchangeSlots(Exchange.COINBASE, { status: 'closed' });
      if (coinbase.error) {
        console.warn('coinbase closed with error', coinbase.error);
        toast.add(disconnectedWsToastMessage(t, language, Exchange.COINBASE));
      }
    }
  }, [coinbase.status, coinbase.error]);
  const { waitFor: waitForCoinbase } = useWaitForStatus(coinbase.status);

  // * Binance WS
  const binancePongTimeout = useRef<number | null>(null);
  const binance = useWebSocket<string | object, BinanceWsTicker[]>(
    `${BINANCE_WS_URL}/!ticker@arr`,
    {
      initialize: binanceInitialize,
      onMessage: (data) => {
        handleBinanceMessage(
          data,
          binanceTickers,
          handleSetBinanceTickers,
          THROTTLE_DELAY,
          binanceMiddleware,
        );
      },
      ...COMMON_WS_OPTIONS,
    },
  );
  useEffect(() => {
    if (binance.status === 'open') {
      handleSetExchangeSlots(Exchange.BINANCE, { status: 'open' });
    } else if (binance.status === 'closed') {
      handleSetExchangeSlots(Exchange.BINANCE, { status: 'closed' });
      if (binancePongTimeout.current) {
        clearTimeout(binancePongTimeout.current);
        binancePongTimeout.current = null;
      }
      if (binance.error) {
        console.warn('binance closed with error', binance.error);
        toast.add(disconnectedWsToastMessage(t, language, Exchange.BINANCE));
      }
    }
  }, [binance.status, binance.error]);
  const { waitFor: waitForBinance } = useWaitForStatus(binance.status);

  // * Upbit WS
  const upbit = useWebSocket<string | object, UpbitWsTicker>(UPBIT_WS_URL, {
    initialize: upbitInitialize,
    onMessage: (data) => {
      handleUpbitMessage(
        data,
        upbitTickers,
        handleSetUpbitTickers,
        THROTTLE_DELAY,
        upbitMiddleware,
      );
    },
    ...COMMON_WS_OPTIONS,
    binary: true,
  });
  useEffect(() => {
    if (upbit.status === 'open') {
      handleSetExchangeSlots(Exchange.UPBIT, { status: 'open' });
    } else if (upbit.status === 'closed') {
      handleSetExchangeSlots(Exchange.UPBIT, { status: 'closed' });
      if (upbit.error) {
        console.warn('upbit closed with error', upbit.error);
        toast.add(disconnectedWsToastMessage(t, language, Exchange.UPBIT));
      }
    }
  }, [upbit.status, upbit.error]);
  const { waitFor: waitForUpbit } = useWaitForStatus(upbit.status);

  // * Bithumb WS
  const bithumb = useWebSocket<string | object, BithumbWsTicker>(BITHUMB_WS_URL, {
    initialize: bithumbInitialize,
    onMessage: (data) => {
      handleBithumbMessage(
        data,
        bithumbTickers,
        handleSetBithumbTickers,
        THROTTLE_DELAY,
        bithumbMiddleware,
      );
    },
    ...COMMON_WS_OPTIONS,
    binary: true,
  });
  useEffect(() => {
    if (bithumb.status === 'open') {
      handleSetExchangeSlots(Exchange.BITHUMB, { status: 'open' });
    } else if (bithumb.status === 'closed') {
      handleSetExchangeSlots(Exchange.BITHUMB, { status: 'closed' });
      if (bithumb.error) {
        console.warn('bithumb closed with error', bithumb.error);
        toast.add(disconnectedWsToastMessage(t, language, Exchange.BITHUMB));
      }
    }
  }, [bithumb.status, bithumb.error]);
  const { waitFor: waitForBithumb } = useWaitForStatus(bithumb.status);

  // * Kraken WS
  const kraken = useWebSocket<string | object, any>(KRAKEN_WS_URL, {
    initialize: krakenInitialize,
    onMessage: (data) => {
      handleKrakenMessage(
        data,
        krakenTickers,
        handleSetKrakenTickers,
        THROTTLE_DELAY,
        krakenMiddleware,
      );
    },
    ...COMMON_WS_OPTIONS,
  });
  useEffect(() => {
    if (kraken.status === 'open') {
      handleSetExchangeSlots(Exchange.KRAKEN, { status: 'open' });
    } else if (kraken.status === 'closed') {
      handleSetExchangeSlots(Exchange.KRAKEN, { status: 'closed' });
      if (kraken.error) {
        console.warn('kraken closed with error', kraken.error);
        toast.add(disconnectedWsToastMessage(t, language, Exchange.KRAKEN));
      }
    }
  }, [kraken.status, kraken.error]);
  const { waitFor: waitForKraken } = useWaitForStatus(kraken.status);

  // * OKX WS
  const okx = useWebSocket<string | object, any>(OKX_WS_URL, {
    initialize: okxInitialize,
    onMessage: (data) => {
      handleOkxMessage(
        data,
        okxTickers,
        handleSetOkxTickers,
        THROTTLE_DELAY,
        okxMiddleware,
      );
    },
    ...COMMON_WS_OPTIONS,
  });
  useEffect(() => {
    if (okx.status === 'open') {
      handleSetExchangeSlots(Exchange.OKX, { status: 'open' });
    } else if (okx.status === 'closed') {
      handleSetExchangeSlots(Exchange.OKX, { status: 'closed' });
      if (okx.error) {
        console.warn('okx closed with error', okx.error);
        toast.add(disconnectedWsToastMessage(t, language, Exchange.OKX));
      }
    }
  }, [okx.status, okx.error]);
  const { waitFor: waitForOkx } = useWaitForStatus(okx.status);

  // * Bitbank WS
  const bitbank = useWebSocket<string | object, string | number>(BITBANK_WS_URL, {
    initialize: bitbankInitialize,
    onMessage: (data) => {
      // console.log('data', data);
      // Ping 메시지에 대한 Pong 응답
      if (data === 2) {
        bitbank.send('3');
        return;
      }
      // 연결됨 응답 시 구독 요청
      if ((data as string).startsWith('40')) {
        Object.values(bitbankTickers).forEach((tk, i) => {
          const message =
            '42' +
            JSON.stringify([
              'join-room',
              `ticker_${tk.base.toLowerCase()}_${tk.quote.toLowerCase()}`,
            ]);
          setTimeout(() => bitbank.send(message), 100 * i);
        });
      }
      if ((data as string).startsWith('42')) {
        const [, payload] = (data as string).split('42');
        if (payload && payload.startsWith('[') && payload.endsWith(']')) {
          const [, tickerData] = JSON.parse(payload);
          if (tickerData) {
            // console.log('tickerData', tickerData);
            handleBitbankMessage(
              tickerData as BitbankWsTicker,
              bitbankTickers,
              handleSetBitbankTickers,
              THROTTLE_DELAY,
              bitbankMiddleware,
            );
          }
        }
      }
    },
    ...COMMON_WS_OPTIONS,
  });
  useEffect(() => {
    if (bitbank.status === 'open') {
      handleSetExchangeSlots(Exchange.BITBANK, { status: 'open' });
    } else if (bitbank.status === 'closed') {
      handleSetExchangeSlots(Exchange.BITBANK, { status: 'closed' });
      if (bitbank.error) {
        console.warn('bitbank closed with error', bitbank.error);
        toast.add(disconnectedWsToastMessage(t, language, Exchange.BITBANK));
      }
    }
  }, [bitbank.status, bitbank.error]);
  const { waitFor: waitForBitbank } = useWaitForStatus(bitbank.status);

  // * 초기화 함수
  const initialize = useCallback((tickers: ClientTicker[]) => {
    // 거래소별 초기화 티커 목록
    const coinbaseTks = tickers.filter((t) => t.exchange === Exchange.COINBASE);
    const binanceTks = tickers.filter((t) => t.exchange === Exchange.BINANCE);
    const upbitTks = tickers.filter((t) => t.exchange === Exchange.UPBIT);
    const bithumbTks = tickers.filter((t) => t.exchange === Exchange.BITHUMB);
    const krakenTks = tickers.filter((t) => t.exchange === Exchange.KRAKEN);
    const okxTks = tickers.filter((t) => t.exchange === Exchange.OKX);
    const bitbankTks = tickers.filter((t) => t.exchange === Exchange.BITBANK);

    // * Coinbase 초기화 함수 설정
    if (coinbaseTks.length > 0) {
      initCoinbaseTickers(coinbaseTks, handleSetCoinbaseTickers);
      setCoinbaseInitialize(() => initCoinbaseWs(coinbaseTks));
    }
    // * Binance 초기화 함수 설정
    if (binanceTks.length > 0) {
      initBinanceTickers(binanceTks, handleSetBinanceTickers);
      setBinanceInitialize(() => initBinanceWs(binancePongTimeout));
    }
    // * Upbit 초기화 함수 설정
    if (upbitTks.length > 0) {
      initUpbitTickers(upbitTks, handleSetUpbitTickers);
      setUpbitInitialize(() => initUpbitWs(upbitTks));
    }
    // * Bithumb 초기화 함수 설정
    if (bithumbTks.length > 0) {
      initBithumbTickers(bithumbTks, handleSetBithumbTickers);
      setBithumbInitialize(() => initBithumbWs(bithumbTks));
    }
    // * Kraken 초기화 함수 설정
    if (krakenTks.length > 0) {
      initKrakenTickers(krakenTks, handleSetKrakenTickers);
      setKrakenInitialize(() => initKrakenWs(krakenTks));
    }
    // * OKX 초기화 함수 설정
    if (okxTks.length > 0) {
      initOkxTickers(okxTks, handleSetOkxTickers);
      setOkxInitialize(() => initOkxWs(okxTks));
    }
    // * Bitbank 초기화 함수 설정
    if (bitbankTks.length > 0) {
      initBitbankTickers(bitbankTks, handleSetBitbankTickers);
      setBitbankInitialize(() => initBitbankWs());
    }
  }, []);

  useEffect(() => {
    // * Coinbase WS 연결 제어
    if (exchangeSlots[Exchange.COINBASE]?.slot && coinbase.status !== 'open') {
      if (coinbaseInitialize)
        connectCoinbase(coinbase, toast, waitForCoinbase, t, language);
    } else if (!exchangeSlots[Exchange.COINBASE]?.slot && coinbase.status === 'open') {
      closeCoinbase(coinbase, toast, t, language);
    }
    // * Binance WS 연결 제어
    if (exchangeSlots[Exchange.BINANCE]?.slot && binance.status !== 'open') {
      if (binanceInitialize) connectBinance(binance, toast, waitForBinance, t, language);
    } else if (!exchangeSlots[Exchange.BINANCE]?.slot && binance.status === 'open') {
      closeBinance(binance, toast, t, language);
    }
    // * Upbit WS 연결 제어
    if (exchangeSlots[Exchange.UPBIT]?.slot && upbit.status !== 'open') {
      if (upbitInitialize) connectUpbit(upbit, toast, waitForUpbit, t, language);
    } else if (!exchangeSlots[Exchange.UPBIT]?.slot && upbit.status === 'open') {
      closeUpbit(upbit, toast, t, language);
    }
    // * Bithumb WS 연결 제어
    if (exchangeSlots[Exchange.BITHUMB]?.slot && bithumb.status !== 'open') {
      if (bithumbInitialize) connectBithumb(bithumb, toast, waitForBithumb, t, language);
    } else if (!exchangeSlots[Exchange.BITHUMB]?.slot && bithumb.status === 'open') {
      closeBithumb(bithumb, toast, t, language);
    }
    // * Kraken WS 연결 제어
    if (exchangeSlots[Exchange.KRAKEN]?.slot && kraken.status !== 'open') {
      if (krakenInitialize) connectKraken(kraken, toast, waitForKraken, t, language);
    } else if (!exchangeSlots[Exchange.KRAKEN]?.slot && kraken.status === 'open') {
      closeKraken(kraken, toast, t, language);
    }
    // * OKX WS 연결 제어
    if (exchangeSlots[Exchange.OKX]?.slot && okx.status !== 'open') {
      if (okxInitialize) connectOkx(okx, toast, waitForOkx, t, language);
    } else if (!exchangeSlots[Exchange.OKX]?.slot && okx.status === 'open') {
      closeOkx(okx, toast, t, language);
    }
    // * Bitbank WS 연결 제어
    if (exchangeSlots[Exchange.BITBANK]?.slot && bitbank.status !== 'open') {
      if (bitbankInitialize) connectBitbank(bitbank, toast, waitForBitbank, t, language);
    } else if (!exchangeSlots[Exchange.BITBANK]?.slot && bitbank.status === 'open') {
      closeBitbank(bitbank, toast, t, language);
    }
  }, [
    exchangeSlots,
    coinbaseInitialize,
    binanceInitialize,
    upbitInitialize,
    bithumbInitialize,
    krakenInitialize,
    okxInitialize,
    bitbankInitialize,
  ]);

  // * 활성화된 거래소 목록
  const exchanges = useMemo(() => {
    return Object.entries(exchangeSlots)
      .filter(([, { slot }]) => slot)
      .sort(([, a], [, b]) => (a.slot < b.slot ? -1 : 1))
      .map(([e]) => e) as Exchange[];
  }, [exchangeSlots]);

  // * 거래소 목록 변경
  const changeExchanges = (exs: Exchange[]) => {
    const newSlots: ExchangeSlotStore = {};
    exs.forEach((ex, i) => {
      newSlots[ex] = { slot: i + 1, status: exchangeSlots[ex]?.status || 'idle' };
    });
    setExchangeSlots(newSlots);
    setTickerSettings({ exchanges: exs });
  };

  // * 북마크 추가
  const toggleBookmark = useCallback(
    debounce((base: string, setter: (value: React.SetStateAction<boolean>) => void) => {
      setBookmarks((prev) => {
        const included = prev.includes(base);
        if (!included && prev.length >= 20) {
          toast.add({
            type: 'warning',
            description: t.toastMessages.bookmarkLimits,
          });
          setter(() => false);
          return prev;
        }
        if (included) {
          const newBookmarks = prev.filter((b) => b !== base);
          setTickerSettings({ bookmarks: newBookmarks });
          return newBookmarks;
        } else {
          const newBookmarks = [...prev, base];
          setTickerSettings({ bookmarks: newBookmarks });
          return newBookmarks;
        }
      });
    }, 500),
    [],
  );

  const getTickers = (exchange: Exchange) => {
    switch (exchange) {
      case Exchange.COINBASE:
        return coinbaseTickers;
      case Exchange.BINANCE:
        return binanceTickers;
      case Exchange.UPBIT:
        return upbitTickers;
      case Exchange.BITHUMB:
        return bithumbTickers;
      case Exchange.KRAKEN:
        return krakenTickers;
      case Exchange.OKX:
        return okxTickers;
      case Exchange.BITBANK:
        return bitbankTickers;
      default:
        return null;
    }
  };

  return {
    initialize,
    exchangeSlots,
    exchanges,
    changeExchanges,
    setMiddleware,
    bookmarks,
    toggleBookmark,
    getTickers,
    coinbaseTickers,
    binanceTickers,
    upbitTickers,
    bithumbTickers,
    krakenTickers,
    okxTickers,
    bitbankTickers,
  };
}
