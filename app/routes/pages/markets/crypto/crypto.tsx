import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Freeze } from 'react-freeze';
import {
  type LoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';
import { useLocation } from 'react-router';

import { cryptoLoader } from '~/.server/controllers/markets.controller';
import { control } from '~/.server/lib/utils';
import { MIN, OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { useExchangeRate } from '~/hooks/use-exchange-rate';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import useTickers from '~/hooks/use-tickers/use-tickers';
import { bts, formatQuery, parseQuery } from '~/lib/utils';
import type { loader as assetStatLoader } from '~/routes/apis/markets/asset-stat';
import type { loader as assetStatsLoader } from '~/routes/apis/markets/asset-stat-list';

import type { ClientAssetStat } from '../types/crypto';
import type { ClientTicker } from '../types/exchanges';
import CryptoHeader from './components/crypto-header';
import CryptoDetails from './components/details/crypto-details';
import CryptoCategory from './components/filters/crypto-category';
import CryptoNetworks from './components/filters/crypto-networks';
import CryptoOrder from './components/filters/crypto-order';
import CryptoSearch from './components/filters/crypto-search';
import CryptoGrid from './components/grid/crypto-grid';
import CryptoItem from './components/grid/crypto-item';
import CryptoSkeleton from './components/grid/crypto-skeleton';
import ForexItem from './components/grid/forex-item';
import {
  MobileCryptoFilterButton,
  MobileCryptoFilterDrawer,
} from './components/mobile-filters/mobile-filter-drawer';
import TickerSettingsSheet from './components/settings/ticker-settings-sheet';
import { sortAssetStats } from './utils/utils';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(cryptoLoader, args);
};

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  const paramsToCheck = ['orderBy', 'keyword', 'networks', 'group', 'details'];
  return paramsToCheck.some((key) => {
    const currentVal = currentUrl.searchParams.get(key);
    const nextVal = nextUrl.searchParams.get(key);
    return currentVal !== nextVal;
  });
};

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  const { t } = data;
  return [{ title: t.meta.title }, { name: 'description', content: t.meta.description }];
};

export default function CollectionsPage() {
  const {
    t: _t,
    crypto: promiseCrypto,
    tickers: promiseTickers,
    details: initialDetails,
  } = useLoaderData<typeof loader>();
  const [cryptoInitialized, setCryptoInitialized] = useState(false);
  const [tickersInitialized, setTickersInitialized] = useState(false);
  const [initialTickers, setInitialTickers] = useState<ClientTicker[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [bookmarkStats, setBookmarkStats] = useState<ClientAssetStat[]>([]);
  const [assetStats, setAssetStats] = useState<ClientAssetStat[]>([]);
  const [queries, setQueries] = useQueries<{
    orderBy?: OrderBy;
    keyword?: string;
    networks?: Network[];
    group?: string;
    details?: string;
  }>();

  // * 초기화
  useEffect(() => {
    if (promiseCrypto instanceof Promise && !cryptoInitialized) {
      promiseCrypto
        .then(({ bookmarkAssetStats, assetStats }) => {
          document.startViewTransition(() => {
            setBookmarkStats(bookmarkAssetStats.items);
            setAssetStats(assetStats.items);
            setCursor(assetStats.cursor);
            setCryptoInitialized(true);
          });
        })
        .catch((error) => console.error(error));
    }
  }, [promiseCrypto, cryptoInitialized]);
  useEffect(() => {
    if (promiseTickers instanceof Promise && !tickersInitialized) {
      promiseTickers
        .then((data) => {
          setInitialTickers(data.items);
          setTickersInitialized(true);
        })
        .catch((error) => console.error(error));
    }
  }, [promiseTickers, tickersInitialized]);

  const {
    initialize,
    exchanges,
    changeExchanges,
    setMiddleware,
    bookmarks,
    toggleBookmark,
    getTickers,
  } = useTickers();
  useEffect(() => {
    if (tickersInitialized && initialTickers.length > 0) {
      initialize(initialTickers);
    }
  }, [tickersInitialized, initialTickers, initialize]);

  // * Exchange Rate Crank
  const { crank } = useExchangeRate();
  const timeId = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (timeId.current) clearTimeout(timeId.current);
    timeId.current = setInterval(() => {
      crank();
    }, 1 * MIN);
    return () => {
      if (timeId.current) clearInterval(timeId.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // * 쿼리 파라미터가 바뀌면 데이터 초기화
  const reset = () => {
    flushSync(() => {
      setBookmarkStats([]);
      setAssetStats([]);
      setInitialTickers([]);
      setCursor(null);
      setCryptoInitialized(false);
      setTickersInitialized(false);
    });
    // 스크롤 최상단으로 이동
    const root = document.getElementById('root');
    root?.scrollTo({ top: 0, behavior: 'instant' });
  };
  useEffect(() => {
    reset();
  }, [queries.orderBy, queries.keyword, queries.networks, queries.group]);

  // * 무한 스크롤
  const { fetcher, isLoading } = useEasyFetcher<typeof assetStatsLoader>((data) => {
    if (data.message) return console.error(data.message);
    if (data.items?.length > 0) {
      if (
        bookmarkStats[bookmarkStats.length - 1]?.asset.slug ===
          data.items[data.items.length - 1]?.asset.slug ||
        assetStats[assetStats.length - 1]?.asset.slug ===
          data.items[data.items.length - 1]?.asset.slug
      ) {
        return;
      }
      setAssetStats((prev) => {
        const newStats = [...prev, ...data.items].filter(
          (item, index, self) =>
            index === self.findIndex((t) => t.asset.symbol === item.asset.symbol),
        );
        return newStats;
      });
      setCursor(data.cursor || null);
    } else {
      setCursor(null);
    }
  });
  const { observerTarget } = useObserver(
    assetStats,
    () => {
      const query = formatQuery({
        cursor,
        orderBy: queries.orderBy,
        keyword: queries.keyword,
        networks: queries.networks,
        group: queries.group,
        limit: 30,
      });
      fetcher.load(`/api/markets/asset-stats?${query}`);
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // * 거래소 설정
  const [settingsOpen, setSettingsOpen] = useState(false);

  // * 북마크 변경 처리
  const prevBookmarks = useRef<string[]>([]);
  useEffect(() => {
    const newBookmark = bookmarks.find((item) => !prevBookmarks.current.includes(item));
    const removedBookmark = prevBookmarks.current.find(
      (item) => !bookmarks.includes(item),
    );
    if (newBookmark) {
      document.startViewTransition(() =>
        setAssetStats((prev) => {
          const assetStatIndex = prev.findIndex(
            (stat) => stat.asset.symbol === newBookmark,
          );
          if (assetStatIndex === -1) return prev;
          setBookmarkStats((prevBookmark) => {
            const isAlreadyBookmarked = prevBookmark.find(
              (stat) => stat.asset.symbol === newBookmark,
            );
            if (isAlreadyBookmarked) return prevBookmark;
            const newBookmarkStats = [...prevBookmark, { ...prev[assetStatIndex] }];
            return sortAssetStats(newBookmarkStats, queries.orderBy);
          });
          const newStats = [...prev];
          newStats.splice(assetStatIndex, 1);
          return sortAssetStats(newStats, queries.orderBy);
        }),
      );
    }
    if (removedBookmark) {
      document.startViewTransition(() =>
        setBookmarkStats((prev) => {
          const assetStatIndex = prev.findIndex(
            (stat) => stat.asset.symbol === removedBookmark,
          );
          if (assetStatIndex === -1) return prev;
          setAssetStats((prevStats) => {
            const isAlreadyInStats = prevStats.find(
              (stat) => stat.asset.symbol === removedBookmark,
            );
            if (isAlreadyInStats) return prevStats;
            const newStats = [{ ...prev[assetStatIndex] }, ...prevStats];
            return sortAssetStats(newStats, queries.orderBy);
          });
          const newBookmarks = [...prev];
          newBookmarks.splice(assetStatIndex, 1);
          return sortAssetStats(newBookmarks, queries.orderBy);
        }),
      );
    }
    prevBookmarks.current = bookmarks;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookmarks]);

  // * 상세 다이얼로그
  const [crypto, setCrypto] = useState<ClientAssetStat | null>(null);
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const opened = useRef(false);
  const handleDetailsOpen = useCallback(
    (assetStat: ClientAssetStat) => {
      setCrypto(assetStat);
      setOpen(true);
      opened.current = true;
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('details', bts(assetStat._id));
        return params;
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [setQueries],
  );
  const handleDetailsClose = useCallback(() => {
    flushSync(() => document.startViewTransition(() => setPaused(false)));
    setTimeout(() => {
      flushSync(() => setOpen(false));
    }, 10);
    setTimeout(() => {
      setCrypto(null);
    }, 300);
  }, []);
  const pauseTimeId = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (open) {
      pauseTimeId.current = setTimeout(() => {
        setPaused(true);
      }, 300);
    } else if (!open && paused) {
      document.startViewTransition(() => setPaused(false));
    }
    if (!open && opened.current) {
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.delete('details');
        return params;
      });
    }
    return () => {
      if (pauseTimeId.current) {
        clearTimeout(pauseTimeId.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (initialDetails && tickersInitialized) {
      setCrypto(initialDetails);
      setOpen(true);
      opened.current = true;
    }
  }, [initialDetails, tickersInitialized]);
  // 뒤로/앞으로 가기 스택에 따라 상세 다이얼로그 열기/닫기
  const location = useLocation();
  const { fetcher: detailsFetcher } = useEasyFetcher<typeof assetStatLoader>((data) => {
    if (data.message) return console.error(data.message);
    if (data) {
      handleDetailsOpen(data);
    }
  });
  useEffect(() => {
    const query = parseQuery(location.search);
    if (query.details && !open) {
      if (initialDetails && query.details === bts(initialDetails._id)) {
        handleDetailsOpen(initialDetails);
        return;
      }
      const bookMarkAsset = bookmarkStats.find((stat) => bts(stat._id) === query.details);
      if (bookMarkAsset) {
        handleDetailsOpen(bookMarkAsset);
        return;
      }
      const asset = assetStats.find((stat) => bts(stat._id) === query.details);
      if (asset) {
        handleDetailsOpen(asset);
        return;
      }
      if (!bookMarkAsset && !asset) {
        setTimeout(() => {
          detailsFetcher.load(`/api/markets/asset-stats/${query.details}`);
        }, 100); // page not found 방지용 딜레이
      }
    } else if (!query.details && open) {
      handleDetailsClose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  // 상세 쿼리 변경된 경우
  const prevDetails = useRef<string | null>(null);
  useEffect(() => {
    if (queries.details !== prevDetails.current) {
      prevDetails.current = queries.details;
    }
  }, [queries.details]);

  return (
    <div className="relative pb-8">
      <CryptoDetails
        open={open}
        onClose={handleDetailsClose}
        crypto={crypto}
        exchanges={exchanges}
        setSettingsOpen={setSettingsOpen}
        setMiddleware={setMiddleware}
        getTickers={getTickers}
        isBookmarked={crypto ? bookmarks.includes(crypto.asset.symbol) : false}
        toggleBookmark={toggleBookmark}
      />
      <CryptoHeader>
        <div className="flex w-full flex-wrap items-start justify-between">
          <div className="flex flex-1">
            <div className="flex flex-1 flex-col items-start @4xl:flex-row @4xl:gap-3">
              <div className="flex w-full justify-between gap-4 @4xl:w-auto">
                {/* Sheet 오픈 버튼 */}
                <TickerSettingsSheet
                  open={settingsOpen}
                  setOpen={setSettingsOpen}
                  exchanges={exchanges}
                  changeExchanges={changeExchanges}
                />
                <div className="hidden h-9 items-center @4xl:flex">
                  <CryptoCategory />
                </div>
                {/* 모바일 필터 드로워 버튼 */}
                <div className="flex items-center gap-2 @4xl:hidden">
                  <CryptoSearch className="text-xs" />
                  <MobileCryptoFilterButton />
                </div>
              </div>
            </div>
          </div>
          {/* 모바일 필터 드로워 버튼 */}
          <div className="hidden items-center gap-3 @4xl:flex @5xl:hidden">
            <CryptoSearch />
            <MobileCryptoFilterButton />
          </div>
          <div className="hidden items-center gap-3 @5xl:flex">
            <CryptoSearch />
            <CryptoNetworks />
            <CryptoOrder />
          </div>
        </div>
        <MobileCryptoFilterDrawer />
      </CryptoHeader>
      <div className="px-4 py-8">
        <Freeze freeze={paused}>
          <CryptoGrid>
            {queries.group === 'stablecoin' && <ForexItem />}
            {bookmarkStats.map((assetStat) => (
              <CryptoItem
                key={assetStat.asset.symbol}
                assetStat={assetStat}
                exchanges={exchanges}
                getTickers={getTickers}
                isBookmarked={true}
                toggleBookmark={toggleBookmark}
                onClick={handleDetailsOpen}
              />
            ))}
            {assetStats.map((assetStat) => (
              <CryptoItem
                key={assetStat.asset.symbol}
                assetStat={assetStat}
                exchanges={exchanges}
                getTickers={getTickers}
                toggleBookmark={toggleBookmark}
                onClick={handleDetailsOpen}
              />
            ))}
            {(!cryptoInitialized || !tickersInitialized || isLoading) &&
              Array.from({ length: 30 }).map((_, i) => <CryptoSkeleton key={i} />)}
            {cursor && <div ref={observerTarget} />}
          </CryptoGrid>
        </Freeze>
        {paused && (
          <CryptoGrid>
            {Array.from({ length: bookmarkStats.length + assetStats.length }).map(
              (_, i) => (
                <CryptoSkeleton key={i} />
              ),
            )}
          </CryptoGrid>
        )}
      </div>
    </div>
  );
}
