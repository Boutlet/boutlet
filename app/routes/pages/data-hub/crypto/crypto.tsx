import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Freeze } from 'react-freeze';
import {
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
  useLocation,
  useNavigationType,
} from 'react-router';

import { cryptoPageLoader } from '~/.server/controllers/data-hub/crypto.controller';
import { MIN, OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import { useExchangeRate } from '~/hooks/use-exchange-rate';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import { useCryptoTickersStore } from '~/hooks/use-tickers/stores/use-crypto-tickers-store';
import useCryptoTickers from '~/hooks/use-tickers/use-crypto-tickers';
import { cryptoListApi } from '~/lib/api/data-hub/crypto/crypto.api';
import { mergeMeta } from '~/lib/meta';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';
import { useDetailsDialogStore } from '~/stores/use-details-dialog-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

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

export const loader = cryptoPageLoader;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  const paramsToCheck = ['orderBy', 'keyword', 'networks', 'group', 'symbol'];
  return paramsToCheck.some((key) => {
    const currentVal = currentUrl.searchParams.get(key);
    const nextVal = nextUrl.searchParams.get(key);
    return currentVal !== nextVal;
  });
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function CryptoPage() {
  const {
    t: _t,
    crypto: promiseCrypto,
    tickers: promiseTickers,
    details: initialDetails,
  } = useLoaderData<typeof loader>();
  const [cryptoInitialized, setCryptoInitialized] = useState(false);
  const [tickersInitialized, setTickersInitialized] = useState(false);
  const [initialTickers, setInitialTickers] = useState<WarehouseTicker[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [bookmarkCryptoList, setBookmarkCryptoList] = useState<CryptoAsset[]>([]);
  const [cryptoList, setCryptoList] = useState<CryptoAsset[]>([]);
  const [queries, setQueries] = useQueries<{
    orderBy?: OrderBy;
    keyword?: string;
    networks?: Network[];
    group?: string;
    symbol?: string;
  }>();

  // * 초기화
  useEffect(() => {
    if (promiseCrypto instanceof Promise && !cryptoInitialized) {
      promiseCrypto
        .then(({ bookmarkCryptoList, cryptoList }) => {
          document.startViewTransition(() => {
            setBookmarkCryptoList(bookmarkCryptoList.items);
            setCryptoList(cryptoList.items);
            setCursor(cryptoList.cursor);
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
          setInitialTickers(data.items as any);
          setTickersInitialized(true);
        })
        .catch((error) => console.error(error));
    }
  }, [promiseTickers, tickersInitialized]);

  // * useDirectTickers 대신 프록시 형태 티커 사용
  const { exchanges, changeExchanges, bookmarks, toggleBookmark } =
    useCryptoTickers(initialTickers);

  useEffect(() => {
    return () => {
      useCryptoTickersStore.getState().resetCryptoTickers();
    };
  }, []);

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
      useCryptoTickersStore.getState().resetCryptoTickers();
      setBookmarkCryptoList([]);
      setCryptoList([]);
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
  const [isLoading, setIsLoading] = useState(false);
  const fetchMoreCrypto = useCallback(() => {
    setIsLoading(true);
    cryptoListApi({
      cursor,
      orderBy: queries.orderBy,
      keyword: queries.keyword,
      networks: queries.networks,
      group: queries.group,
      limit: 40,
    })
      .then(({ ok, data }) => {
        if (ok === false)
          return console.error(data.error?.message || 'Crypto list fetch failed');
        if (data.items?.length > 0) {
          setCryptoList((prev) => [...prev, ...data.items]);
          setCursor(data.cursor || null);
        } else {
          setCursor(null);
        }
      })
      .catch((error) => console.error(error))
      .finally(() => setIsLoading(false));
  }, [queries, cursor, setCryptoList, setCursor, setIsLoading]);
  const { observerTarget } = useObserver(cryptoList, fetchMoreCrypto, {
    threshold: 1,
    rootMargin: '50px',
  });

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
        setCryptoList((prev) => {
          const cryptoIndex = prev.findIndex((crypto) => crypto.symbol === newBookmark);
          if (cryptoIndex === -1) return prev;
          setBookmarkCryptoList((prevBookmark) => {
            const isAlreadyBookmarked = prevBookmark.find(
              (crypto) => crypto.symbol === newBookmark,
            );
            if (isAlreadyBookmarked) return prevBookmark;
            const newBookmarkList = [...prevBookmark, { ...prev[cryptoIndex] }];
            return sortAssetStats(newBookmarkList, queries.orderBy);
          });
          const newList = [...prev];
          newList.splice(cryptoIndex, 1);
          return sortAssetStats(newList, queries.orderBy);
        }),
      );
    }
    if (removedBookmark) {
      document.startViewTransition(() =>
        setBookmarkCryptoList((prev) => {
          const cryptoIndex = prev.findIndex(
            (crypto) => crypto.symbol === removedBookmark,
          );
          if (cryptoIndex === -1) return prev;
          setBookmarkCryptoList((prevBookmark) => {
            const isAlreadyBookmarked = prevBookmark.find(
              (crypto) => crypto.symbol === removedBookmark,
            );
            if (isAlreadyBookmarked) return prevBookmark;
            const newBookmarkList = [...prevBookmark, { ...prev[cryptoIndex] }];
            return sortAssetStats(newBookmarkList, queries.orderBy);
          });
          const newList = [...prev];
          newList.splice(cryptoIndex, 1);
          return sortAssetStats(newList, queries.orderBy);
        }),
      );
    }
    prevBookmarks.current = bookmarks;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookmarks]);

  // * 상세 다이얼로그
  const [crypto, setCrypto] = useState<CryptoAsset | null>(null);
  const { open, handleOpen, handleClose } = useDetailsDialogStore();
  const [paused, setPaused] = useState(false);
  const { tab } = useSideBarStore();
  const isDesktop = useDesktopQuery();
  useEffect(() => {
    if (!isDesktop && tab) {
      setPaused(true);
    } else if (!isDesktop && !tab) {
      setPaused(false);
    }
  }, [isDesktop, tab]);
  const opened = useRef(false);
  const handleDetailsOpen = useCallback(
    (cryptoAsset: CryptoAsset) => {
      setCrypto(cryptoAsset);
      handleOpen();
      opened.current = true;
      requestAnimationFrame(() => {
        setQueries(() => {
          const params = new URLSearchParams(window.location.search);
          params.set('symbol', cryptoAsset.symbol);
          return params;
        });
      });
    },
    [setQueries, handleOpen],
  );
  const handleDetailsClose = useCallback(() => {
    flushSync(() => document.startViewTransition(() => setPaused(false)));
    setTimeout(() => {
      flushSync(() => handleClose());
    }, 10);
    setTimeout(() => {
      setCrypto(null);
    }, 300);
  }, [handleClose]);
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
        params.delete('symbol');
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
      requestAnimationFrame(() => {
        setCrypto(initialDetails);
        handleOpen();
        opened.current = true;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDetails, tickersInitialized]);
  // 뒤로가기시 상세 다이얼로그 닫기
  const location = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType === 'POP') {
      if (open && !tab) {
        setCrypto(null);
        handleClose();
        setQueries((params) => {
          params.delete('symbol');
          return params;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, navigationType]);

  // * 페이지 바뀔 때 상세 다이얼로그 닫기
  useEffect(() => {
    return () => {
      handleClose();
    };
  }, [handleClose]);

  // ? 디버그
  useEffect(() => {
    // console.log('bookmarkCryptoList', bookmarkCryptoList);
    // console.log('cryptoList', cryptoList);
  }, [bookmarkCryptoList, cryptoList]);

  return (
    <div className="relative pb-8">
      <CryptoDetails
        open={open}
        onClose={handleDetailsClose}
        crypto={crypto}
        exchanges={exchanges}
        setSettingsOpen={setSettingsOpen}
        isBookmarked={crypto ? bookmarks.includes(crypto.symbol) : false}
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
            {bookmarkCryptoList.map((cryptoAsset) => (
              <CryptoItem
                key={cryptoAsset.symbol}
                crypto={cryptoAsset}
                exchanges={exchanges}
                isBookmarked={true}
                toggleBookmark={toggleBookmark}
                onClick={handleDetailsOpen}
              />
            ))}
            {cryptoList.map((cryptoAsset) => (
              <CryptoItem
                key={cryptoAsset.symbol}
                crypto={cryptoAsset}
                exchanges={exchanges}
                toggleBookmark={toggleBookmark}
                onClick={handleDetailsOpen}
              />
            ))}
            {(!cryptoInitialized || !tickersInitialized || isLoading) &&
              Array.from({ length: 40 }).map((_, i) => <CryptoSkeleton key={i} />)}
            {cursor && <div ref={observerTarget} className="relative bottom-150" />}
          </CryptoGrid>
        </Freeze>
        {paused && (
          <CryptoGrid>
            {Array.from({ length: bookmarkCryptoList.length + cryptoList.length }).map(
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
