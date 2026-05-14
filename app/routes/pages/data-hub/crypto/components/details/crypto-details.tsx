import { XIcon } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';

import { CRYPTO_RESEARCH_SLUG } from '~/common/channel';
import { Currency } from '~/common/config';
import { Exchange, ExchangeType, OrderBy } from '~/common/constants';
import type { SafePost } from '~/common/types/data.types';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import Settings from '~/components/svg/settings.svg?react';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import TradingViewWidget from '~/components/ui/trading-view';
import { useCurrency } from '~/hooks/use-currency';
import { useMobileQuery } from '~/hooks/use-media-query';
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
import { CRYPTO_EXCHANGES } from '../settings/ticker-settings-sheet';
import CryptoChart from './components/crypto-chart';
import CryptoChartExchange from './components/crypto-chart-exchange';
import CryptoDesc from './components/crypto-desc';
import CryptoDexInfo from './components/crypto-dex-info';
import { CryptoDialog } from './components/crypto-dialog';
import CryptoInfo from './components/crypto-info';
import CryptoNews from './components/crypto-news';
import CryptoResearches from './components/crypto-researches';
import CryptoStats from './components/crypto-stats';
import CryptoTicker from './components/crypto-ticker';

interface Props {
  open: boolean;
  onClose?: () => void;
  crypto?: CryptoAsset;
  className?: string;
  exchanges: Exchange[];
  setSettingsOpen: (open: boolean) => void;
  isBookmarked?: boolean;
  toggleBookmark: (
    base: string,
    setter: (value: React.SetStateAction<boolean>) => void,
  ) => void;
}

export default function CryptoDetails({
  open,
  onClose,
  crypto,
  className,
  exchanges,
  setSettingsOpen,
  isBookmarked,
  toggleBookmark,
}: Props) {
  const isMobile = useMobileQuery();

  return (
    <CryptoDialog open={open} onClose={onClose} showCloseButton={!isMobile}>
      <div className={cn('@container relative h-full w-full', className)}>
        {crypto && (
          <CryptoDetailsContent
            crypto={crypto}
            onClose={onClose}
            exchanges={exchanges}
            setSettingsOpen={setSettingsOpen}
            isBookmarked={isBookmarked}
            toggleBookmark={toggleBookmark}
          />
        )}
      </div>
    </CryptoDialog>
  );
}

interface CryptoDetailsContentProps {
  crypto: CryptoAsset;
  onClose?: () => void;
  exchanges: Exchange[];
  setSettingsOpen: (open: boolean) => void;
  isBookmarked?: boolean;
  toggleBookmark: (
    base: string,
    setter: (value: React.SetStateAction<boolean>) => void,
  ) => void;
}

const CryptoDetailsContent = memo(function CryptoDetailsContent({
  crypto,
  onClose,
  exchanges,
  setSettingsOpen,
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
    // if (unit === '1d') {
    //   setCryptoPosts(null);
    //   return;
    // }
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

  // * 레이아웃 변경 감지하여 ScrollArea 강제 리플로우
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!contentRef.current || !viewportRef.current) return;
    const ro = new ResizeObserver(() => {
      const v = viewportRef.current!;
      v.dispatchEvent(new Event('scroll'));
    });
    ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, []);

  // * DEX 여부
  const isDexSupported = useMemo(() => {
    if (['BTC', 'ETH', 'SOL'].includes(crypto.symbol)) {
      return true;
    }
    return false;
    // return (
    //   crypto.networks?.some((network) =>
    //     [
    //       Network.ETHEREUM,
    //       Network.BASE,
    //       Network.ARBITRUM,
    //       Network.POLYGON,
    //       Network.SOLANA,
    //     ].includes(network as Network),
    //   ) ?? false
    // );
  }, [crypto.symbol]);

  return (
    <div className="grid h-full w-full grid-cols-1 overflow-hidden @4xl:grid-cols-[auto_1fr] @4xl:gap-8 @8xl:gap-14 @9xl:gap-24">
      {/* @4xl이상: 좌측 코인기본정보 */}
      <div
        className={cn(
          'mt-6 hidden flex-col gap-5 pl-4 @4xl:flex @4xl:w-100 @6xl:mt-8 @6xl:w-106 @6xl:pl-8 @8xl:w-126 @8xl:pl-24',
          { 'gap-4': isDexSupported },
        )}
      >
        <CryptoInfo
          t={t}
          crypto={crypto}
          isBookmarked={isBookmarked}
          toggleBookmark={toggleBookmark}
        />
        <CryptoTicker crypto={crypto} decimals={decimals} tickers={tickers} />
        {isDexSupported && <CryptoDexInfo crypto={crypto} ticker={tickers[0]} />}
        <CryptoStats crypto={crypto} tickers={tickers} />

        <CryptoDesc crypto={crypto} />
      </div>

      {/* @4xl미만: 내부스크롤 컨텐츠, @4xl이상: 우측 코인상세정보 */}
      <ScrollArea
        ref={viewportRef}
        className="h-[calc(100dvh-3rem-1px)] px-0 pt-0 pb-12 t:h-[calc(100vh-var(--header-t-h)-6rem)] t:pb-0 d:h-[calc(100vh-var(--header-d-h)-3rem)] @md:px-4 @2xl:mt-6 @4xl:pr-8 @4xl:pl-0 @8xl:pr-24"
      >
        {/* @4xl미만 코인기본정보 디스플레이 */}
        <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
          <div>
            <CryptoInfo
              t={t}
              crypto={crypto}
              isBookmarked={isBookmarked}
              toggleBookmark={toggleBookmark}
            />
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute top-2 right-2 z-10 text-muted-foreground"
              onClick={onClose}
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </Button>
          </div>
          <CryptoTicker crypto={crypto} decimals={decimals} tickers={tickers} />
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
                    <Button
                      size="icon-sm"
                      variant="outline"
                      className="size-6.5 text-muted-foreground @2xl:size-8 [&_svg:not([class*='size-'])]:size-4 @2xl:[&_svg:not([class*='size-'])]:size-4"
                      onClick={() => setSettingsOpen(true)}
                    >
                      <Settings />
                    </Button>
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
          <div ref={contentRef} className="min-w-0">
            <SmoothFadeIn offsetX={0} replayKey={cryptoResearches?.length}>
              <div className="@container pt-px pb-7.5">
                <CryptoResearches posts={cryptoResearches} />
              </div>
            </SmoothFadeIn>
          </div>
        )}

        {/* @4xl미만 코인스탯 디스플레이 */}
        {/* <div className="mx-2 mb-8 flex flex-col gap-4 pt-4 @sm:mx-4 @md:mx-0 @2xl:pt-0 @4xl:hidden">
          {isDexSupported && <CryptoDexInfo crypto={crypto} ticker={tickers[0]} />}
          <CryptoStats crypto={crypto} tickers={tickers} />
          <CryptoDesc crypto={crypto} className="px-2 @sm:px-0" />
        </div> */}

        {/* 하단 관련 뉴스 */}
        <div ref={contentRef} className="min-w-0">
          <SmoothFadeIn offsetX={0} replayKey={cryptoNews?.length}>
            <div className="@container pt-1.5 pb-8">
              <CryptoNews news={cryptoNews} />
            </div>
          </SmoothFadeIn>
        </div>
      </ScrollArea>
    </div>
  );
});
