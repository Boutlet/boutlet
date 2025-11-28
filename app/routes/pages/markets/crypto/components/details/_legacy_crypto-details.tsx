import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { Currency } from '~/common/config';
import { Exchange, ExchangeType, OrderBy, SocialType } from '~/common/constants';
import type { ItemsData } from '~/common/types';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import Settings from '~/components/svg/settings.svg?react';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import TradingViewWidget from '~/components/ui/trading-view';
import { useCurrency } from '~/hooks/use-currency';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import useObserver from '~/hooks/use-observer';
import { useTheme } from '~/hooks/use-theme';
import type { Ticker, TickerStore } from '~/hooks/use-tickers/types/types';
import { getPriceScale } from '~/lib/price-scale';
import { cn, fetchJson, formatQuery } from '~/lib/utils';
import type { loader as socialListLoader } from '~/routes/apis/socials/social-list';

import type { ClientAssetStat } from '../../../types/crypto';
import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import CryptoChart from './components/_legacy_crypto-chart';
import CryptoChartExchange from './components/crypto-chart-exchange';
import CryptoDesc from './components/crypto-desc';
import { CryptoDialog } from './components/crypto-dialog';
import CryptoInfo from './components/crypto-info';
import CryptoInsights from './components/crypto-insights';
import CryptoNews from './components/crypto-news';
import CryptoStats from './components/crypto-stats';
import CryptoTicker from './components/crypto-ticker';

interface Props {
  open: boolean;
  onClose?: () => void;
  crypto?: ClientAssetStat;
  className?: string;
  exchanges: Exchange[];
  setSettingsOpen: (open: boolean) => void;
  setMiddleware: (
    exchange: Exchange,
    middleware: (ticker: Ticker) => void,
    allReset?: boolean,
  ) => void;
  getTickers: (exchange: Exchange) => TickerStore;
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
  setMiddleware,
  getTickers,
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
            setMiddleware={setMiddleware}
            getTickers={getTickers}
            isBookmarked={isBookmarked}
            toggleBookmark={toggleBookmark}
          />
        )}
      </div>
    </CryptoDialog>
  );
}

interface CryptoDetailsContentProps {
  crypto: ClientAssetStat;
  exchanges: Exchange[];
  setSettingsOpen: (open: boolean) => void;
  setMiddleware: (
    exchange: Exchange,
    middleware: (ticker: Ticker) => void,
    allReset?: boolean,
  ) => void;
  getTickers: (exchange: Exchange) => TickerStore;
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
  setMiddleware,
  getTickers,
  isBookmarked,
  toggleBookmark,
}: CryptoDetailsContentProps) {
  const { t } = useCryptoLoaderData();
  const [theme] = useTheme();
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const tickerStores = exchanges
    .map((e) => getTickers(e))
    .filter(
      (store) =>
        store[`${crypto.asset.symbol}-USD`] ||
        store[`${crypto.asset.symbol}-KRW`] ||
        store[`${crypto.asset.symbol}-JPY`] ||
        store[`${crypto.asset.symbol}-USDT`] ||
        store[`${crypto.asset.symbol}-USDC`],
    );
  const selectTicker = useCallback(
    (store: TickerStore | undefined, symbol: string, currency: Currency) => {
      if (!store) return undefined;
      const exchange = Object.values(store)[0]?.exchange;
      if (currency === 'USD') {
        // 통화 USD일 때 우선순위
        switch (exchange) {
          case Exchange.COINBASE:
          case Exchange.KRAKEN:
            return (
              store[`${symbol}-USD`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-KRW`] ??
              store[`${symbol}-JPY`]
            );
          case Exchange.UPBIT:
          case Exchange.BITHUMB:
            return (
              store[`${symbol}-KRW`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USD`] ??
              store[`${symbol}-JPY`]
            );
          default:
            return (
              store[`${symbol}-USD`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-KRW`] ??
              store[`${symbol}-JPY`]
            );
        }
      } else if (currency === 'KRW') {
        // 통화 KRW일 때 우선순위
        switch (exchange) {
          case Exchange.COINBASE:
          case Exchange.KRAKEN:
            return (
              store[`${symbol}-KRW`] ??
              store[`${symbol}-USD`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-JPY`]
            );
          case Exchange.BITBANK:
          case Exchange.COINCHECK:
            return (
              store[`${symbol}-JPY`] ??
              store[`${symbol}-DAI`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-USD`] ??
              store[`${symbol}-KRW`]
            );
          default:
            return (
              store[`${symbol}-KRW`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USD`] ??
              store[`${symbol}-JPY`]
            );
        }
      } else {
        // 통화 JPY일 때 우선순위
        switch (exchange) {
          case Exchange.BITBANK:
          case Exchange.COINCHECK:
            return (
              store[`${symbol}-JPY`] ??
              store[`${symbol}-DAI`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-USD`] ??
              store[`${symbol}-KRW`]
            );
          case Exchange.COINBASE:
          case Exchange.KRAKEN:
            return (
              store[`${symbol}-USD`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-JPY`] ??
              store[`${symbol}-KRW`]
            );
          case Exchange.UPBIT:
          case Exchange.BITHUMB:
            return (
              store[`${symbol}-KRW`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USD`] ??
              store[`${symbol}-JPY`]
            );
          default:
            return (
              store[`${symbol}-JPY`] ??
              store[`${symbol}-USDT`] ??
              store[`${symbol}-USDC`] ??
              store[`${symbol}-USD`] ??
              store[`${symbol}-KRW`]
            );
        }
      }
    },
    [],
  );

  // * 1 ~ 4번째 티커
  const fst = useMemo(() => {
    return tickerStores[0]
      ? selectTicker(tickerStores[0], crypto.asset.symbol, currency)
      : ({
          market: `trading-view:spot:${crypto.asset.symbol}-USD`,
          exchange: 'trading-view',
          type: ExchangeType.SPOT,
          pair: `${crypto.asset.symbol}-USD`,
          base: crypto.asset.symbol,
          quote: 'USD',
          prevPrice: crypto.lastPrice,
          lastPrice: crypto.lastPrice,
          lastPriceChange: crypto.lastPriceChange,
          lastPriceChangePercent: crypto.lastPriceChangePercent,
          volume24h: crypto.volume24h,
        } as Ticker);
  }, [tickerStores, selectTicker, crypto, currency]);
  const snd = selectTicker(tickerStores[1], crypto.asset.symbol, currency);
  const thd = selectTicker(tickerStores[2], crypto.asset.symbol, currency);
  const frt = selectTicker(tickerStores[3], crypto.asset.symbol, currency);
  const priceScale = useMemo(() => {
    if (fst?.base && fst?.quote) {
      return getPriceScale(fst.base, fst.quote, crypto.priceScale ?? 100);
    } else {
      return crypto.priceScale ?? 100;
    }
  }, [fst, crypto]);
  const [chartPairs, setChartPairs] = useState<{ [key in Exchange]?: string }>({});
  const chartExchanges = useMemo(() => {
    const ts = tickerStores
      .map((store) => selectTicker(store, crypto.asset.symbol, currency))
      .filter((tk): tk is Ticker => !!tk && tk.exchange !== 'trading-view');
    if (ts.length > 0) {
      setChartPairs(() => {
        const obj = ts.reduce(
          (acc, tk) => {
            if (!acc[tk.exchange]) acc[tk.exchange] = tk.pair;
            return acc;
          },
          {} as { [key in Exchange]?: string },
        );
        return obj;
      });
    }
    return ts.map((tk) => tk.exchange) as Exchange[];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickerStores.length, exchanges, crypto]);
  const [chartExchange, setChartExchange] = useState<Exchange | null>(
    fst?.exchange === 'trading-view' ? null : ((fst?.exchange as Exchange) ?? null),
  );
  useEffect(() => {
    if (chartExchanges.length > 0) {
      setChartExchange(chartExchanges[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartExchanges, crypto]);
  const handleExchangeChange = useCallback((value: Exchange) => {
    flushSync(() => setChartExchange(value));
  }, []);
  const [chartBase, chartQuote] = useMemo(() => {
    if (chartExchange) {
      const ticker = tickerStores.find(
        (store) =>
          selectTicker(store, crypto.asset.symbol, currency)?.exchange === chartExchange,
      );
      const t = selectTicker(ticker, crypto.asset.symbol, currency);
      return [t?.base ?? crypto.asset.symbol, t?.quote ?? 'USD'];
    } else {
      return [crypto.asset.symbol, 'USD'];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartExchange, crypto]);

  const [chartTab, setChartTab] = useState<'chart' | 'trading-view'>('chart');
  useEffect(() => {
    if (chartExchanges.length === 0) {
      setChartTab('trading-view');
    } else {
      setChartTab('chart');
    }
  }, [chartExchanges, crypto]);

  // * 하단 탭
  const [detailsTab, setDetailsTab] = useState<'news'>('news');

  // * 뉴스
  const [isInitializedNews, setIsInitializedNews] = useState(false);
  const [cryptoNews, setCryptoNews] = useState<ClientSocial[]>([]);
  const [cryptoNewsCursor, setCryptoNewsCursor] = useState<string | null>(null);
  const isNewsFetching = useRef(false);
  // NOTE: not found 에러 때문에 fetch 함수로 데이터 로드
  const fetchInitialNews = useCallback(async (query: string) => {
    const data = await fetchJson<ItemsData<ClientSocial>>(`/api/socials/news?${query}`);
    return data;
  }, []);
  useEffect(() => {
    if (isNewsFetching.current) return;
    isNewsFetching.current = true;
    const query = formatQuery({
      orderBy: OrderBy.DESC,
      types: [SocialType.NEWS],
      symbols: [crypto.asset.symbol],
      lang: language,
    });
    fetchInitialNews(query)
      .then((data) => {
        if (data.items) {
          setCryptoNews(data.items as unknown as ClientSocial[]);
          setCryptoNewsCursor(data.cursor || null);
        }
        setIsInitializedNews(true);
        isNewsFetching.current = false;
      })
      .catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crypto]);

  // * 뉴스 무한스크롤
  const { fetcher: newsMoreFetcher, isLoading: newsMoreLoading } = useEasyFetcher<
    typeof socialListLoader
  >((data) => {
    if (data.message) return console.error(data.message);
    if (data.items?.length > 0) {
      document.startViewTransition(() =>
        setCryptoNews((prev) => [...prev, ...(data.items as unknown as ClientSocial[])]),
      );
      setCryptoNewsCursor(data.cursor || null);
    } else {
      setCryptoNewsCursor(null);
    }
  });
  const { observerTarget } = useObserver(
    cryptoNews,
    () => {
      if (newsMoreLoading) return;
      const query = formatQuery({
        orderBy: OrderBy.DESC,
        types: [SocialType.NEWS],
        symbols: [crypto.asset.symbol],
        lang: language,
        cursor: cryptoNewsCursor,
      });
      newsMoreFetcher.load(`/api/socials?${query}`);
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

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
        <CryptoTicker
          crypto={crypto}
          priceScale={priceScale}
          fst={fst}
          snd={snd}
          thd={thd}
          frt={frt}
        />
        <CryptoInsights
          name={
            language === 'en'
              ? crypto.asset.name
              : language === 'ko'
                ? crypto.asset.nameKo
                : crypto.asset.nameJa
          }
        />
        <CryptoStats crypto={crypto} fst={fst} snd={snd} thd={thd} frt={frt} />
        <CryptoDesc crypto={crypto} />
      </div>

      {/* @4xl미만: 내부스크롤 컨텐츠, @4xl이상: 우측 코인상세정보 */}
      <ScrollArea
        ref={viewportRef}
        className="h-[calc(100dvh-3rem-1px)] px-4 pt-0 t:h-[calc(100vh-var(--header-t-h)-6rem)] d:h-[calc(100vh-var(--header-d-h)-3rem)] @2xl:mt-6 @4xl:pr-8 @4xl:pl-0 @8xl:pr-24"
      >
        {/* @4xl미만 코인기본정보 디스플레이 */}
        <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
          <CryptoInfo
            t={t}
            crypto={crypto}
            isBookmarked={isBookmarked}
            toggleBookmark={toggleBookmark}
          />
          <CryptoTicker
            crypto={crypto}
            priceScale={priceScale}
            fst={fst}
            snd={snd}
            thd={thd}
            frt={frt}
          />
        </div>

        {/* 차트 및 트레이딩뷰 */}
        <div className="min-w-0 @4xl:mt-1">
          <Tabs defaultValue="chart" value={chartTab} onValueChange={setChartTab}>
            <div className="flex w-full items-center justify-between gap-4 @4xl:items-end">
              <TabsList className="z-10">
                {fst && fst.exchange !== 'trading-view' && (
                  <TabsTrigger value="chart">{t.exchanges.chart}</TabsTrigger>
                )}
                <TabsTrigger value="trading-view">{t.exchanges.tradingView}</TabsTrigger>
              </TabsList>
              <div className="flex items-center gap-2">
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
                      className="text-muted-foreground"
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
                    {fst && (
                      <CryptoChart
                        exchange={chartExchange}
                        base={chartBase}
                        quote={chartQuote}
                        unit="5m"
                        priceScale={priceScale}
                        setMiddleware={setMiddleware}
                        className="relative"
                      />
                    )}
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

        {/* @4xl미만 코인스탯 디스플레이 */}
        <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
          <CryptoInsights
            name={
              language === 'en'
                ? crypto.asset.name
                : language === 'ko'
                  ? crypto.asset.nameKo
                  : crypto.asset.nameJa
            }
          />
          <CryptoStats crypto={crypto} fst={fst} snd={snd} thd={thd} frt={frt} />
          <CryptoDesc crypto={crypto} />
        </div>

        {/* 하단 뉴스, ... 탭 */}
        <div ref={contentRef} className="min-w-0 @4xl:mt-1">
          <Tabs defaultValue="news" value={detailsTab} onValueChange={setDetailsTab}>
            <div className="flex w-full items-center justify-between gap-4 @4xl:items-end">
              <TabsList className="z-10">
                <TabsTrigger value="news">{`${t.words.related} ${t.words.articles}`}</TabsTrigger>
              </TabsList>
            </div>

            <BlurFadeIn>
              <TabsContent value="news" className="pb-8" key="news">
                {isInitializedNews && (
                  <BlurFadeInContent>
                    <div className="@container pt-1.5 pb-8">
                      <CryptoNews
                        news={cryptoNews}
                        observerTarget={observerTarget}
                        isNext={Boolean(cryptoNewsCursor)}
                      />
                    </div>
                  </BlurFadeInContent>
                )}
              </TabsContent>
            </BlurFadeIn>
          </Tabs>
        </div>

        {/* @4xl미만 코인추가정보 디스플레이 */}
        <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
          {/*  */}
        </div>
      </ScrollArea>
    </div>
  );
});
