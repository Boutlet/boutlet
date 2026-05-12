import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';

import { Exchange, ExchangeType, OrderBy, SocialType } from '~/common/constants';
import type { ItemsData } from '~/common/types';
import type { ClientSocial } from '~/common/types/client-data.types';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import Settings from '~/components/svg/settings.svg?react';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import TradingViewWidget from '~/components/ui/trading-view';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { useTheme } from '~/hooks/use-theme';
import { useCryptoTickersStore } from '~/hooks/use-tickers/stores/use-crypto-tickers-store';
import type {
  CryptoTicker as LiveCryptoTicker,
  CryptoTickerByMarket,
} from '~/hooks/use-tickers/types/crypto-tickers.types';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { getPriceScale } from '~/lib/price-scale';
import { cn, fetchJson, formatQuery } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import { collectMarketKeysForSymbolRow, getTickers } from '../../utils/select-ticker';
import CryptoChart from './components/crypto-chart';
import CryptoChartExchange from './components/crypto-chart-exchange';
import CryptoDesc from './components/crypto-desc';
import CryptoDexInfo from './components/crypto-dex-info';
import { CryptoDialog } from './components/crypto-dialog';
import CryptoInfo from './components/crypto-info';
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
  return (
    <CryptoDialog open={open} onClose={onClose}>
      <div className={cn('@container relative h-full w-full', className)}>
        {crypto && (
          <CryptoDetailsContent
            crypto={crypto}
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
  exchanges,
  setSettingsOpen,
  isBookmarked,
  toggleBookmark,
}: CryptoDetailsContentProps) {
  const { t } = useCryptoLoaderData();
  const [theme] = useTheme();
  const [language] = useLanguage();
  const [currency] = useCurrency();

  const marketKeys = useMemo(
    () => collectMarketKeysForSymbolRow(exchanges, crypto.asset.symbol, false),
    [exchanges, crypto.asset.symbol],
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
  const tickers = getTickers(
    exchanges,
    tickerStoreSlice,
    crypto.asset.symbol,
    currency,
    false,
  );
  const fst = useMemo(() => {
    return (
      tickers[0] ??
      ({
        market: `trading-view:spot:${crypto.asset.symbol}-USD`,
        exchange: 'trading-view',
        type: ExchangeType.SPOT,
        pair: `${crypto.asset.symbol}-USD`,
        base: crypto.asset.symbol,
        quote: 'USD',
        openPrice: crypto.lastPrice,
        prevPrice: crypto.lastPrice,
        lastPrice: crypto.lastPrice,
        lastPriceChange: crypto.lastPriceChange,
        lastPriceChangePercent: crypto.lastPriceChangePercent,
        volume24h: 0,
        volumeQuote24h: 0,
      } as unknown as LiveCryptoTicker)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickers]);
  const priceScale = useMemo(() => {
    if (fst?.base && fst?.quote) {
      return getPriceScale(fst.base, fst.quote, crypto.priceScale ?? 100);
    } else {
      return crypto.priceScale ?? 100;
    }
  }, [fst, crypto]);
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
      return [chartTicker?.base ?? crypto.asset.symbol, chartTicker?.quote ?? 'USD'];
    } else {
      return [crypto.asset.symbol, 'USD'];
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
  const [isInitializedNews, setIsInitializedNews] = useState(false);
  const [_cryptoNews, setCryptoNews] = useState<ClientSocial[]>([]);
  const isNewsFetching = useRef(false);
  // NOTE: not found 에러 때문에 fetch 함수로 데이터 로드
  const fetchInitialNews = useCallback(async (query: string) => {
    const data = await fetchJson<ItemsData<ClientSocial>>(`/api/socials/news?${query}`);
    return data;
  }, []);
  useEffect(() => {
    if (isNewsFetching.current) return;
    isNewsFetching.current = true;
    const urgencyMin =
      crypto.asset.symbol === 'BTC' ? 6 : crypto.asset.symbol === 'ETH' ? 5 : 3;
    const query = formatQuery({
      orderBy: OrderBy.DESC,
      types: [SocialType.NEWS],
      symbols: [crypto.asset.symbol],
      lang: language,
      limit: 20,
      categories: ['goodNews', 'badNews', 'events', 'announcement'],
      urgency: urgencyMin,
    });
    fetchInitialNews(query)
      .then((data) => {
        if (data.items) {
          setCryptoNews(data.items as unknown as ClientSocial[]);
        }
        setIsInitializedNews(true);
        isNewsFetching.current = false;
      })
      .catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crypto]);

  // * 차트 유닛
  const [unit, setUnit] = useState<CommonCandleUnit>('30m');
  const handleUnitChange = useCallback((value: CommonCandleUnit) => {
    setUnit(value);
  }, []);

  // * 관련 포스트
  const [_, setIsInitializedPosts] = useState(false);
  const [cryptoPosts, setCryptoPosts] = useState<ClientSocial[]>([]);
  const isPostsFetching = useRef(false);
  // NOTE: not found 에러 때문에 fetch 함수로 데이터 로드
  const fetchInitialPosts = useCallback(async (query: string) => {
    const data = await fetchJson<ItemsData<ClientSocial>>(`/api/socials?${query}`);
    return data;
  }, []);
  useEffect(() => {
    if (unit === '1d' || unit === '4h') {
      setCryptoPosts([]);
      return;
    }
    if (isPostsFetching.current) return;
    setIsInitializedPosts(false);
    let limit = 100;
    switch (unit) {
      case '1h':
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
    isPostsFetching.current = true;
    const query = formatQuery({
      orderBy: OrderBy.DESC,
      types: [SocialType.POST],
      symbols: [crypto.asset.symbol],
      lang: language,
      limit,
    });
    fetchInitialPosts(query)
      .then((data) => {
        if (data.items) {
          setCryptoPosts(data.items as unknown as ClientSocial[]);
        }
        setIsInitializedPosts(true);
        isPostsFetching.current = false;
      })
      .catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crypto, unit]);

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
  const isDex = useMemo(() => {
    if (['BTC', 'ETH', 'SOL'].includes(crypto.asset.symbol)) {
      return true;
    }
    return (
      crypto.asset.contracts?.some((contract) =>
        ['ethereum', 'base', 'arbitrum', 'polygon', 'solana'].includes(contract.network),
      ) ?? false
    );
  }, [crypto]);

  // * 크립토 리서치
  const isCheckedResearch = useRef(false);
  // const checkCryptoResearch = useCallback(async (query: string) => {
  //   const data = await fetchJson<ItemsData<ClientSocial>>(`/ai/research/crypto?${query}`);
  //   return data;
  // }, []);
  useEffect(() => {
    if (isCheckedResearch.current) return;
    isCheckedResearch.current = true;
    // TODO: scraper 쪽 리서치 이전 확인
    // const query = formatQuery({
    //   symbol: crypto.asset.symbol,
    // });
    // checkCryptoResearch(query).catch(console.error);
  }, [crypto]);
  const [_isInitializedResearches, setIsInitializedResearches] = useState(false);
  const [_cryptoResearches, setCryptoResearches] = useState<ClientSocial[]>([]);
  const isResearchesFetching = useRef(false);
  // NOTE: not found 에러 때문에 fetch 함수로 데이터 로드
  const fetchInitialResearches = useCallback(async (query: string) => {
    const data = await fetchJson<ItemsData<ClientSocial>>(`/api/socials/news?${query}`);
    return data;
  }, []);
  useEffect(() => {
    if (!crypto || isResearchesFetching.current) return;
    isResearchesFetching.current = true;
    const query = formatQuery({
      orderBy: OrderBy.DESC,
      types: [SocialType.RESEARCH],
      symbols: [crypto.asset.symbol],
      lang: language,
      limit: 4,
    });
    fetchInitialResearches(query)
      .then((data) => {
        if (data.items) {
          setCryptoResearches(data.items as unknown as ClientSocial[]);
        }
        setIsInitializedResearches(true);
        isResearchesFetching.current = false;
      })
      .catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crypto]);

  return (
    <div className="grid h-full w-full grid-cols-1 overflow-hidden @4xl:grid-cols-[auto_1fr] @4xl:gap-8 @8xl:gap-14 @9xl:gap-24">
      {/* @4xl이상: 좌측 코인기본정보 */}
      <div className="mt-6 hidden flex-col gap-4 pl-4 @4xl:flex @4xl:w-100 @6xl:mt-8 @6xl:w-106 @6xl:pl-8 @8xl:w-126 @8xl:pl-24">
        <CryptoInfo
          t={t}
          crypto={crypto}
          isBookmarked={isBookmarked}
          toggleBookmark={toggleBookmark}
        />
        <CryptoTicker crypto={crypto} priceScale={priceScale} tickers={tickers} />
        {isDex && <CryptoDexInfo crypto={crypto} ticker={tickers[0]} />}
        <CryptoStats crypto={crypto} tickers={tickers} />

        <CryptoDesc crypto={crypto} />
      </div>

      {/* @4xl미만: 내부스크롤 컨텐츠, @4xl이상: 우측 코인상세정보 */}
      <ScrollArea
        ref={viewportRef}
        className="h-[calc(100dvh-3rem-1px)] px-4 pt-0 pb-12 t:h-[calc(100vh-var(--header-t-h)-6rem)] t:pb-0 d:h-[calc(100vh-var(--header-d-h)-3rem)] @2xl:mt-6 @4xl:pr-8 @4xl:pl-0 @8xl:pr-24"
      >
        {/* @4xl미만 코인기본정보 디스플레이 */}
        <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
          <CryptoInfo
            t={t}
            crypto={crypto}
            isBookmarked={isBookmarked}
            toggleBookmark={toggleBookmark}
          />
          <CryptoTicker crypto={crypto} priceScale={priceScale} tickers={tickers} />
        </div>

        {/* 차트 및 트레이딩뷰 */}
        <div className="min-w-0 @4xl:mt-1">
          <Tabs defaultValue="chart" value={chartTab} onValueChange={setChartTab}>
            <div className="flex w-full flex-col justify-between gap-4 @2xl:flex-row @2xl:items-center @4xl:items-end">
              <TabsList className="z-10">
                {fst && fst.exchange !== 'trading-view' && (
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
              {fst && fst.exchange !== 'trading-view' && (
                <TabsContent value="chart" className="pb-8" key="chart">
                  <BlurFadeInContent opacityDuration={0.7} filterDuration={0.75}>
                    <CryptoChart
                      exchange={chartExchange}
                      base={chartBase}
                      quote={chartQuote}
                      initialUnit={unit}
                      onUnitChange={handleUnitChange}
                      priceScale={priceScale}
                      ticker={chartTicker}
                      posts={cryptoPosts}
                      className="relative"
                    />
                  </BlurFadeInContent>
                </TabsContent>
              )}
              <TabsContent value="trading-view" className="pb-8" key="trading-view">
                <BlurFadeInContent opacityDuration={1} filterDuration={1.05}>
                  <div className="h-100">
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
        <div ref={contentRef} className="min-w-0">
          <BlurFadeInContent>
            <div className="@container pt-1.5 pb-8">
              {/* <CryptoResearches
                crypto={crypto}
                isInitialized={isInitializedResearches}
                researches={cryptoResearches}
              /> */}
            </div>
          </BlurFadeInContent>
        </div>

        {/* @4xl미만 코인스탯 디스플레이 */}
        <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
          {isDex && <CryptoDexInfo crypto={crypto} ticker={tickers[0]} />}
          <CryptoStats crypto={crypto} tickers={tickers} />
          <CryptoDesc crypto={crypto} />
        </div>

        {/* 하단 관련 뉴스 */}
        <div ref={contentRef} className="min-w-0">
          {isInitializedNews && (
            <BlurFadeInContent>
              <div className="@container pt-1.5 pb-8">
                {/* <CryptoNews crypto={crypto} news={cryptoNews} /> */}
              </div>
            </BlurFadeInContent>
          )}
        </div>

        {/* @4xl미만 코인추가정보 디스플레이 */}
        <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
          {/*  */}
        </div>
      </ScrollArea>
    </div>
  );
});
