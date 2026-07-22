import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from 'react-router';

import { cryptoPageLoader } from '~/.server/controllers/data-hub/crypto.controller';
import { MIN, OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import { useExchangeRate } from '~/hooks/use-exchange-rate';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import { useCryptoTickersStore } from '~/hooks/use-tickers/stores/use-crypto-tickers-store';
import useCryptoTickers from '~/hooks/use-tickers/use-crypto-tickers';
import { cryptoListApi } from '~/lib/api/data-hub/crypto/crypto.api';
import { mergeMeta } from '~/lib/meta';
import {
  restoreScrollWithRetry,
  scrollToInstant,
  scrollToInstantNoRaf,
} from '~/lib/scroll';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';
import {
  type CryptoListQueriesKey,
  cryptoListQueriesKeyEquals,
  useCryptoListStore,
} from '~/stores/use-crypto-list-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import CryptoHeader from './components/crypto-header';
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
import TickerExchangesSettingsTrigger from './components/settings/ticker-exchanges-settings-trigger';
import TickerSettingsSheet from './components/settings/ticker-settings-sheet';
import { normalizeCryptoListQueriesKey } from './utils/parse-crypto-queries-key';
import { sortAssetStats } from './utils/utils';

function wantsListRestore() {
  return useCryptoListStore.getState().shouldRestoreListScroll;
}

function readRestoreCache(queriesKey: CryptoListQueriesKey) {
  if (!wantsListRestore()) return null;
  return useCryptoListStore.getState().getCache(queriesKey);
}

export const loader = cryptoPageLoader;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  // 상세(/crypto/:symbol) ↔ 목록 이동 시에는 목록 필터가 바뀐 게 아니므로 재검증 생략
  const isCryptoList = (pathname: string) =>
    pathname === '/markets/crypto' || pathname === '/markets/crypto/';
  const isCryptoDetails = (pathname: string) =>
    /^\/markets\/crypto\/[^/]+$/.test(pathname);
  if (
    (isCryptoDetails(currentUrl.pathname) && isCryptoList(nextUrl.pathname)) ||
    (isCryptoList(currentUrl.pathname) && isCryptoDetails(nextUrl.pathname))
  ) {
    return false;
  }

  const paramsToCheck = ['orderBy', 'keyword', 'networks', 'group'];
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
    listQueryKey,
  } = useLoaderData<typeof loader>();
  const [queries] = useQueries<{
    orderBy?: OrderBy;
    keyword?: string;
    networks?: Network[] | Network;
    group?: string;
  }>();

  const queriesKey: CryptoListQueriesKey = useMemo(
    () =>
      normalizeCryptoListQueriesKey({
        orderBy: queries.orderBy,
        keyword: queries.keyword,
        networks: queries.networks,
        group: queries.group,
      }),
    [queries.orderBy, queries.keyword, queries.networks, queries.group],
  );

  // * 캐시에서 즉시 hydrate (상세 → 목록 복귀 시 첫 렌더부터 아이템 표시)
  const [bootstrap] = useState(() => {
    const cache = readRestoreCache(queriesKey);
    return {
      fromCache: !!cache,
      bookmarkCryptoList: cache?.bookmarkCryptoList ?? [],
      cryptoList: cache?.cryptoList ?? [],
      cursor: cache?.cursor ?? null,
      cryptoInitialized: !!cache,
    };
  });
  const hydratedFromCache = useRef(bootstrap.fromCache);
  const [cryptoInitialized, setCryptoInitialized] = useState(bootstrap.cryptoInitialized);
  const [initialTickers, setInitialTickers] = useState<WarehouseTicker[]>([]);
  const [cursor, setCursor] = useState<string | null>(bootstrap.cursor);
  const [bookmarkCryptoList, setBookmarkCryptoList] = useState<CryptoAsset[]>(
    bootstrap.bookmarkCryptoList,
  );
  const [cryptoList, setCryptoList] = useState<CryptoAsset[]>(bootstrap.cryptoList);
  const shouldRestoreListScroll = useCryptoListStore((s) => s.shouldRestoreListScroll);
  const pendingScrollRestoreRef = useRef<number | null>(null);

  // 복원할 캐시가 있을 때만 저장된 scrollTop을 사용한다.
  // 일반 진입은 이전 페이지의 root scrollTop을 인계받지 않도록 즉시 0으로 초기화한다.
  useLayoutEffect(() => {
    if (pendingScrollRestoreRef.current != null) return;
    const listStore = useCryptoListStore.getState();
    const rootEl = useRootScrollStore.getState().getRootEl();

    if (bootstrap.fromCache) {
      const top = listStore.getListScroll();
      if (top > 0) {
        pendingScrollRestoreRef.current = top;
        return;
      }

      if (rootEl) scrollToInstantNoRaf(rootEl, 0);
      listStore.consumeRestoreListScroll();
      return;
    }

    if (rootEl) scrollToInstantNoRaf(rootEl, 0);
    listStore.clearListScroll();
    listStore.consumeRestoreListScroll();
  }, [bootstrap.fromCache]);

  const listStateRef = useRef({
    bookmarkCryptoList,
    cryptoList,
    cursor,
    queriesKey,
    cryptoInitialized,
  });
  listStateRef.current = {
    bookmarkCryptoList,
    cryptoList,
    cursor,
    queriesKey,
    cryptoInitialized,
  };

  const flushListCache = useCallback(() => {
    const s = listStateRef.current;
    if (!s.cryptoInitialized) return;
    useCryptoListStore.getState().setCache({
      bookmarkCryptoList: s.bookmarkCryptoList,
      cryptoList: s.cryptoList,
      cursor: s.cursor,
      queriesKey: s.queriesKey,
    });
  }, []);

  useLayoutEffect(() => {
    useCryptoListStore.getState().registerFlushListCache(flushListCache);
    return () => useCryptoListStore.getState().registerFlushListCache(null);
  }, [flushListCache]);

  // * loader 데이터 적용 (Promise / 이미 resolve된 값 모두 처리)
  // 캐시 hydrate로 복원한 경우 첫 페이지 loader로 덮어쓰지 않음 (무한스크롤·스크롤 복원 유지)
  // listQueryKey와 현재 URL 쿼리가 일치할 때만 적용 (필터 변경 직후 stale loader 응답 무시)
  useEffect(() => {
    if (hydratedFromCache.current) return;
    if (
      !cryptoListQueriesKeyEquals(normalizeCryptoListQueriesKey(listQueryKey), queriesKey)
    )
      return;

    let cancelled = false;
    Promise.resolve(promiseCrypto as any)
      .then((data) => {
        if (cancelled || !data?.cryptoList) return;
        if (hydratedFromCache.current) return;
        if (
          !cryptoListQueriesKeyEquals(
            normalizeCryptoListQueriesKey(listQueryKey),
            queriesKey,
          )
        )
          return;
        const apply = () => {
          setBookmarkCryptoList(data.bookmarkCryptoList.items);
          setCryptoList(data.cryptoList.items);
          setCursor(data.cryptoList.cursor);
          setCryptoInitialized(true);
        };
        if (typeof document.startViewTransition === 'function') {
          document.startViewTransition(apply);
        } else {
          apply();
        }
      })
      .catch((error) => console.error(error));
    return () => {
      cancelled = true;
    };
  }, [promiseCrypto, listQueryKey, queriesKey]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve(promiseTickers as any)
      .then((data) => {
        if (cancelled || !data?.items) return;
        setInitialTickers(data.items as WarehouseTicker[]);
      })
      .catch((error) => console.error(error));
    return () => {
      cancelled = true;
    };
  }, [promiseTickers]);

  // * useDirectTickers 대신 프록시 형태 티커 사용
  const { exchanges, changeExchanges, bookmarks, toggleBookmark } =
    useCryptoTickers(initialTickers);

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

  // * 쿼리 파라미터가 바뀌면 데이터 초기화 (최초 마운트 스킵)
  const isFirstQueriesEffect = useRef(true);
  const prevQueriesKeyRef = useRef(queriesKey);
  const reset = () => {
    flushSync(() => {
      useCryptoTickersStore.getState().resetCryptoTickers();
      useCryptoListStore.getState().clearCache();
      useCryptoListStore.getState().clearListScroll();
      useCryptoListStore.getState().consumeRestoreListScroll();
      hydratedFromCache.current = false;
      pendingScrollRestoreRef.current = null;
      setBookmarkCryptoList([]);
      setCryptoList([]);
      setInitialTickers([]);
      setCursor(null);
      setCryptoInitialized(false);
    });
    const root = document.getElementById('root');
    root?.scrollTo({ top: 0, behavior: 'instant' });
  };

  // * 쿼리 변경 시 layout 단계에서 즉시 reset (stale cache sync effect 방지)
  useLayoutEffect(() => {
    if (isFirstQueriesEffect.current) {
      isFirstQueriesEffect.current = false;
      prevQueriesKeyRef.current = queriesKey;
      return;
    }

    const prevQueriesKey = prevQueriesKeyRef.current;
    prevQueriesKeyRef.current = queriesKey;

    // orderBy 기본값 보정이나 networks 순서 변경처럼 의미상 같은 쿼리는
    // 상세에서 돌아온 캐시를 초기화하지 않는다.
    if (cryptoListQueriesKeyEquals(prevQueriesKey, queriesKey)) return;

    reset();
  }, [queriesKey]);

  // * queries가 준비된 뒤 캐시 miss였다면 한 번 더 hydrate 시도 (뒤로가기 복귀 전용)
  useLayoutEffect(() => {
    if (cryptoInitialized || hydratedFromCache.current) return;
    if (!wantsListRestore()) return;
    const cache = useCryptoListStore.getState().getCache(queriesKey);
    if (!cache) return;
    hydratedFromCache.current = true;
    setBookmarkCryptoList(cache.bookmarkCryptoList);
    setCryptoList(cache.cryptoList);
    setCursor(cache.cursor);
    setCryptoInitialized(true);
    const top = useCryptoListStore.getState().getListScroll();
    if (top > 0) pendingScrollRestoreRef.current = top;
  }, [cryptoInitialized, queriesKey]);

  // * 리스트 캐시 동기화 (loader·URL 쿼리 일치 시에만 — stale 저장 방지)
  useEffect(() => {
    if (!cryptoInitialized) return;
    if (
      !cryptoListQueriesKeyEquals(normalizeCryptoListQueriesKey(listQueryKey), queriesKey)
    )
      return;
    useCryptoListStore.getState().setCache({
      bookmarkCryptoList,
      cryptoList,
      cursor,
      queriesKey,
    });
  }, [
    bookmarkCryptoList,
    cryptoList,
    cursor,
    cryptoInitialized,
    listQueryKey,
    queriesKey,
  ]);

  // * 무한 스크롤
  const [isLoading, setIsLoading] = useState(false);
  const fetchMoreCrypto = useCallback(() => {
    setIsLoading(true);
    const networks = !queries.networks
      ? undefined
      : Array.isArray(queries.networks)
        ? [...queries.networks]
        : [queries.networks];
    cryptoListApi({
      cursor,
      orderBy: queries.orderBy,
      keyword: queries.keyword,
      networks,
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

  // * 스크롤 복원 (리스트 렌더·높이 확보 후 — flag는 복원 성공 시 consume)
  useLayoutEffect(() => {
    const top = pendingScrollRestoreRef.current;
    if (top == null || !cryptoInitialized) return;

    const listStore = useCryptoListStore.getState();
    const rootStore = useRootScrollStore.getState();
    const el = rootStore.getRootEl();
    if (!el) return;

    const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxTop >= top - 2) {
      scrollToInstant(el, top);
      pendingScrollRestoreRef.current = null;
      listStore.consumeRestoreListScroll();
      return;
    }

    scrollToInstant(el, top);
    const cancelRetry = restoreScrollWithRetry(el, top, {
      maxAttempts: 24,
      tolerance: 2,
    });
    requestAnimationFrame(() => {
      const latestMax = Math.max(0, el.scrollHeight - el.clientHeight);
      if (latestMax >= top - 2) {
        pendingScrollRestoreRef.current = null;
        listStore.consumeRestoreListScroll();
      }
    });
    return cancelRetry;
  }, [
    cryptoInitialized,
    cryptoList.length,
    bookmarkCryptoList.length,
    shouldRestoreListScroll,
  ]);

  // 페이지 벗어날 때 캐시·스크롤 저장 + 복원 요청
  useEffect(() => {
    return () => {
      flushListCache();
      const listStore = useCryptoListStore.getState();
      const scrollTop = useRootScrollStore.getState().getScrollTop();
      if (scrollTop > 0) {
        listStore.setListScroll(scrollTop);
      }
      listStore.requestRestoreListScroll();
    };
  }, [flushListCache]);

  return (
    <div className="relative pb-8">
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
                >
                  <TickerExchangesSettingsTrigger exchanges={exchanges} />
                </TickerSettingsSheet>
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
        <CryptoGrid>
          {queries.group === 'stablecoin' && <ForexItem />}
          {bookmarkCryptoList.map((cryptoAsset) => (
            <CryptoItem
              key={cryptoAsset.symbol}
              crypto={cryptoAsset}
              exchanges={exchanges}
              isBookmarked={true}
              toggleBookmark={toggleBookmark}
            />
          ))}
          {cryptoList.map((cryptoAsset) => (
            <CryptoItem
              key={cryptoAsset.symbol}
              crypto={cryptoAsset}
              exchanges={exchanges}
              toggleBookmark={toggleBookmark}
            />
          ))}
          {(!cryptoInitialized || (isLoading && !hydratedFromCache.current)) &&
            Array.from({ length: 40 }).map((_, i) => <CryptoSkeleton key={i} />)}
          {cursor && <div ref={observerTarget} className="relative bottom-150" />}
        </CryptoGrid>
      </div>
    </div>
  );
}
