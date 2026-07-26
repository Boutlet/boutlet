import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';

import { CRYPTO_RESEARCH_SLUG } from '~/common/channel';
import { Currency } from '~/common/config';
import { Exchange, ExchangeType, OrderBy } from '~/common/constants';
import type { SafePost } from '~/common/types/data.types';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import TradingViewWidget from '~/components/ui/trading-view';
import { useCurrency } from '~/hooks/use-currency';
import { useTheme } from '~/hooks/use-theme';
import { useCryptoTickersStore } from '~/hooks/use-tickers/stores/use-crypto-tickers-store';
import type {
  CryptoTicker as LiveCryptoTicker,
  CryptoTickerByMarket,
} from '~/hooks/use-tickers/types/crypto-tickers.types';
import { newsList } from '~/lib/api/posts/news-list.api';
import { postsList } from '~/lib/api/posts/posts-list.api';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { News } from '~/lib/warehouse/types/news/news.types';
import { useFeedStore } from '~/stores/use-feed-store';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import { collectMarketKeysForSymbolRow, getTickers } from '../../utils/select-ticker';
import TickerSettingsIconTrigger from '../settings/ticker-settings-icon-trigger';
import { CRYPTO_EXCHANGES } from '../settings/ticker-settings-sheet';
import CryptoChart from './components/crypto-chart';
import CryptoChartExchange from './components/crypto-chart-exchange';
import CryptoDesc from './components/crypto-desc';
// import CryptoDexInfo from './components/crypto-dex-info';
import CryptoInfo from './components/crypto-info';
import CryptoNews from './components/crypto-news';
import CryptoResearches from './components/crypto-researches';
import CryptoStats from './components/crypto-stats';
import CryptoTicker from './components/crypto-ticker';

interface Props {
  crypto: CryptoAsset;
  className?: string;
  exchanges: Exchange[];
  isBookmarked?: boolean;
  toggleBookmark: (
    base: string,
    setter: (value: React.SetStateAction<boolean>) => void,
  ) => void;
}

export default function CryptoDetails({
  crypto,
  className,
  exchanges,
  isBookmarked,
  toggleBookmark,
}: Props) {
  return (
    <div className={cn('@container relative w-full', className)}>
      <CryptoDetailsContent
        crypto={crypto}
        exchanges={exchanges}
        isBookmarked={isBookmarked}
        toggleBookmark={toggleBookmark}
      />
    </div>
  );
}

interface CryptoDetailsContentProps {
  crypto: CryptoAsset;
  exchanges: Exchange[];
  isBookmarked?: boolean;
  toggleBookmark: (
    base: string,
    setter: (value: React.SetStateAction<boolean>) => void,
  ) => void;
}

const CryptoDetailsContent = memo(function CryptoDetailsContent({
  crypto,
  exchanges,
  isBookmarked,
  toggleBookmark,
}: CryptoDetailsContentProps) {
  const { t, availableResearchAssets } = useCryptoLoaderData();
  const [theme] = useTheme();
  const [currency] = useCurrency();

  const marketKeys = useMemo(
    () => collectMarketKeysForSymbolRow(exchanges, crypto.symbol, false),
    [exchanges, crypto.symbol],
  );

  const rowTickerSelector = useCallback(
    (s: { tickersByMarket: CryptoTickerByMarket }) =>
      marketKeys.map((k) => s.tickersByMarket[k]),
    [marketKeys],
  );
  const rowTickerSlots = useCryptoTickersStore(useShallow(rowTickerSelector));

  const tickerStoreSlice = useMemo(() => {
    const m: CryptoTickerByMarket = {};
    marketKeys.forEach((k, i) => {
      const tk = rowTickerSlots[i];
      if (tk) m[k] = tk;
    });
    return m;
  }, [marketKeys, rowTickerSlots]);

  // * 1 ~ 4번째 티커
  const tickers = getTickers(exchanges, tickerStoreSlice, crypto.symbol, currency, false);
  const fst = useMemo(() => {
    return (
      tickers[0] ??
      ({
        market: `trading-view:spot:${crypto.symbol}-USD`,
        exchange: 'trading-view',
        type: ExchangeType.SPOT,
        pair: `${crypto.symbol}-USD`,
        base: crypto.symbol,
        quote: 'USD',
        openPrice: crypto.stats?.price ?? 0,
        prevPrice: crypto.stats?.price ?? 0,
        lastPrice: crypto.stats?.price ?? 0,
        lastPriceChange: crypto.stats?.priceChange24h ?? 0,
        lastPriceChangePercent: crypto.stats?.priceChangePct24h ?? 0,
        volume24h: 0,
        volumeQuote24h: 0,
      } as unknown as LiveCryptoTicker)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers]);
  // 티커 스토어 초기화 전에도 UI가 항상 최소 1개 ticker를 갖도록
  const displayTickers = useMemo(
    () => (tickers.length > 0 ? tickers : [fst]),
    [tickers, fst],
  );
  const symbolDecimals = useCryptoTickersStore((s) => s.decimalsMap[crypto.symbol]);
  const decimals = useMemo(() => {
    if (symbolDecimals) {
      if (currency === Currency.USD) return symbolDecimals.USD;
      if (currency === Currency.KRW) return symbolDecimals.KRW;
      return symbolDecimals.JPY;
    }
    return currency === Currency.USD ? 4 : 2;
  }, [symbolDecimals, currency]);
  const [chartPairs, setChartPairs] = useState<{ [key in Exchange]?: string }>({});
  const chartExchanges = useMemo(() => {
    if (tickers.length > 0) {
      setChartPairs(() => {
        const obj = tickers.reduce(
          (acc, tk) => {
            if (!acc[tk.exchange]) acc[tk.exchange] = tk.pair;
            return acc;
          },
          {} as { [key in Exchange]?: string },
        );
        return obj;
      });
    }
    return tickers.map((tk) => tk.exchange) as Exchange[];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers.length, exchanges, crypto]);
  const [chartExchange, setChartExchange] = useState<Exchange | null>(
    tickers[0]?.exchange || null,
  );
  useEffect(() => {
    if (chartExchanges.length > 0) {
      setChartExchange(chartExchanges[0]);
    }
  }, [chartExchanges, crypto]);
  const handleExchangeChange = useCallback((value: Exchange) => {
    flushSync(() => setChartExchange(value));
  }, []);
  const chartTicker = useMemo(() => {
    if (chartExchange) {
      return tickers.find((tk) => tk.exchange === chartExchange);
    } else {
      return null;
    }
  }, [chartExchange, tickers]);
  const [chartBase, chartQuote] = useMemo(() => {
    if (chartTicker) {
      return [chartTicker?.base ?? crypto.symbol, chartTicker?.quote ?? 'USD'];
    } else {
      return [crypto.symbol, 'USD'];
    }
  }, [chartTicker, crypto]);

  const [chartTab, setChartTab] = useState<'chart' | 'trading-view'>('chart');
  useEffect(() => {
    if (chartExchanges.length === 0) {
      setChartTab('trading-view');
    } else {
      setChartTab('chart');
    }
  }, [chartExchanges, crypto]);

  // * 뉴스
  const [cryptoNews, setCryptoNews] = useState<News[] | null>(null);
  const fetchNews = useCallback(() => {
    newsList({
      symbols: [crypto.symbol],
      limit: 14,
    })
      .then(({ ok, data }) => {
        if (ok === false)
          return console.error(data.error?.message || 'News list fetch failed');
        if (!data.items) return;
        setCryptoNews(data.items);
      })
      .catch(console.error);
  }, [crypto.symbol]);
  useEffect(() => {
    fetchNews();
  }, [fetchNews]);

  // * 차트 유닛
  const [unit, setUnit] = useState<CommonCandleUnit>('30m');
  const handleUnitChange = useCallback((value: CommonCandleUnit) => {
    setUnit(value);
  }, []);

  // * 관련 포스트
  const {
    addFilesById,
    addCodeHtmlsByPostId,
    addPaywallsByPostId,
    addLockedPaywallsByPostId,
  } = useFeedStore();
  const mergeGlobalMaps = useCallback(
    (data: {
      filesById?: any;
      codeHtmlsByPostId?: any;
      paywallsByPostId?: any;
      lockedPaywallsByPostId?: any;
    }) => {
      if (data.filesById) addFilesById(data.filesById);
      if (data.codeHtmlsByPostId) addCodeHtmlsByPostId(data.codeHtmlsByPostId);
      if (data.paywallsByPostId) addPaywallsByPostId(data.paywallsByPostId);
      if (data.lockedPaywallsByPostId)
        addLockedPaywallsByPostId(data.lockedPaywallsByPostId);
    },
    [addFilesById, addCodeHtmlsByPostId, addPaywallsByPostId, addLockedPaywallsByPostId],
  );
  const [cryptoPosts, setCryptoPosts] = useState<SafePost[] | null>(null);
  useEffect(() => {
    let limit = 100;
    switch (unit) {
      case '1d':
      case '4h':
        limit = 500;
        break;
      case '1h':
        limit = 300;
        break;
      case '30m':
      case '10m':
        limit = 200;
        break;
      case '1m':
      case '5m':
      default:
        limit = 100;
        break;
    }
    postsList({
      orderBy: OrderBy.DESC,
      relatedAssets: [crypto.symbol],
      limit,
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Post list fetch failed');
        }
        if (data.items) {
          setCryptoPosts(data.items);
          mergeGlobalMaps(data);
        }
      })
      .catch(console.error);
  }, [crypto, unit, mergeGlobalMaps]);

  // * 크립토 리서치
  const isShowCryptoResearches = useMemo(() => {
    return availableResearchAssets.includes(crypto.symbol);
  }, [availableResearchAssets, crypto.symbol]);
  const [cryptoResearches, setCryptoResearches] = useState<SafePost[] | null>(null);
  useEffect(() => {
    if (!isShowCryptoResearches) return;
    postsList({
      orderBy: OrderBy.DESC,
      channelSlug: CRYPTO_RESEARCH_SLUG,
      relatedAssets: [crypto.symbol],
      limit: 10,
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Post list fetch failed');
        }
        if (data.items) {
          setCryptoResearches(data.items);
          mergeGlobalMaps(data);
        }
      })
      .catch(console.error);
  }, [isShowCryptoResearches, crypto, mergeGlobalMaps]);

  // * DEX 여부
  // const isDexSupported = useMemo(() => {
  //   if (['BTC', 'ETH', 'SOL'].includes(crypto.symbol)) {
  //     return true;
  //   }
  //   return false;
  // }, [crypto.symbol]);

  return (
    <div className="grid w-full grid-cols-1 pb-12 @4xl:grid-cols-[auto_1fr] @4xl:gap-8 @8xl:gap-14 @9xl:gap-24">
      {/* @4xl이상: 좌측 코인기본정보 */}
      <div
        className={cn(
          'mt-6 hidden flex-col gap-6 pl-4',
          '@4xl:sticky @4xl:top-[calc((var(--header-d-h)+32px))] @4xl:flex @4xl:w-100 @4xl:self-start',
          '@6xl:mt-8 @6xl:w-106 @6xl:pl-8 @8xl:w-126 @8xl:pl-24',
          // { 'gap-4': isDexSupported },
        )}
      >
        <CryptoInfo
          t={t}
          crypto={crypto}
          isBookmarked={isBookmarked}
          toggleBookmark={toggleBookmark}
        />
        <CryptoTicker crypto={crypto} decimals={decimals} tickers={displayTickers} />
        {/* {isDexSupported && <CryptoDexInfo crypto={crypto} ticker={displayTickers[0]} />} */}
        <CryptoStats crypto={crypto} tickers={displayTickers} />

        <CryptoDesc crypto={crypto} />
      </div>

      {/* @4xl미만: 모바일 컨텐츠, @4xl이상: 우측 코인상세정보 */}
      <div className="min-w-0 px-0 pt-0 @md:px-4 @2xl:mt-6 @4xl:pr-8 @4xl:pl-0 @8xl:pr-24">
        {/* @4xl미만 코인기본정보 디스플레이 */}
        <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
          <div>
            <CryptoInfo
              t={t}
              crypto={crypto}
              isBookmarked={isBookmarked}
              toggleBookmark={toggleBookmark}
            />
          </div>
          <CryptoTicker crypto={crypto} decimals={decimals} tickers={displayTickers} />
        </div>

        {/* 차트 및 트레이딩뷰 */}
        <div className="min-w-0 @4xl:mt-1">
          <Tabs
            variant="capsule"
            defaultValue="chart"
            value={chartTab}
            onValueChange={setChartTab}
          >
            <div className="flex w-full flex-col justify-between gap-4 px-2 @sm:px-4 @md:px-0 @2xl:flex-row @2xl:items-center @4xl:items-end">
              <TabsList className="z-10">
                {fst && CRYPTO_EXCHANGES.includes(fst.exchange as any) && (
                  <TabsTrigger value="chart">{t.exchanges.chart}</TabsTrigger>
                )}
                <TabsTrigger value="trading-view">{t.exchanges.tradingView}</TabsTrigger>
              </TabsList>
              <div className="flex items-center justify-between gap-2 @2xl:justify-start">
                <CryptoChartExchange
                  exchange={chartExchange}
                  exchanges={chartExchanges}
                  handleExchangeChange={handleExchangeChange}
                  pairs={chartPairs}
                />
                <Tooltip>
                  <TooltipTrigger>
                    <TickerSettingsIconTrigger />
                  </TooltipTrigger>
                  <TooltipContent>{t.words.settings}</TooltipContent>
                </Tooltip>
              </div>
            </div>

            <BlurFadeIn>
              {fst && CRYPTO_EXCHANGES.includes(fst.exchange as any) && (
                <TabsContent value="chart" className="pb-8" key="chart">
                  <BlurFadeInContent opacityDuration={0.7} filterDuration={0.75}>
                    <CryptoChart
                      exchange={chartExchange}
                      base={chartBase}
                      quote={chartQuote}
                      initialUnit={unit}
                      onUnitChange={handleUnitChange}
                      ticker={chartTicker}
                      posts={cryptoPosts}
                      className="relative"
                      toolsClassName="px-2 @sm:px-4 @md:px-0"
                    />
                  </BlurFadeInContent>
                </TabsContent>
              )}
              <TabsContent value="trading-view" className="pb-8" key="trading-view">
                <BlurFadeInContent opacityDuration={1} filterDuration={1.05}>
                  <div className="h-133 @md:h-100">
                    <TradingViewWidget
                      exchange={chartExchange}
                      exchangeType={ExchangeType.SPOT}
                      pair={`${chartBase}-${chartQuote}`}
                      theme={theme}
                    />
                  </div>
                </BlurFadeInContent>
              </TabsContent>
            </BlurFadeIn>
          </Tabs>
        </div>

        {/* 리서치 리포트 */}
        {isShowCryptoResearches && (
          <div className="min-w-0">
            <SmoothFadeIn offsetX={0} replayKey={cryptoResearches?.length}>
              <div className="@container pt-px pb-7.5">
                <CryptoResearches posts={cryptoResearches} />
              </div>
            </SmoothFadeIn>
          </div>
        )}

        {/* 하단 관련 뉴스 */}
        <div className="min-w-0">
          <SmoothFadeIn offsetX={0} replayKey={cryptoNews?.length}>
            <div className="@container pt-1.5 pb-8">
              <CryptoNews news={cryptoNews} />
            </div>
          </SmoothFadeIn>
        </div>
      </div>
    </div>
  );
});
