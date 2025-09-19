/* eslint-disable jsx-a11y/tabindex-no-positive */
/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  type LoaderFunctionArgs,
  type MetaFunction,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
  useLocation,
} from 'react-router';

import { discoverLoader } from '~/.server/controllers/collectibles.controller';
import { control } from '~/.server/lib/utils';
import { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import { bts, formatQuery, parseQuery } from '~/lib/utils';
import type { loader as collectiblesLoader } from '~/routes/apis/collectibles/collectibles';

import type { ClientCollectible } from '../types/discover';
import CollectibleDetails from './components/collectible-details/collectible-details';
import MobileCollectibleDetails from './components/collectible-details/mobile-collectible-details';
import CollectibleHeader from './components/collectible-header';
import CollectibleNetworks from './components/collectible-networks';
import CollectibleOrder from './components/collectible-order';
import CollectibleSearch from './components/collectible-search';
import CollectionFilter from './components/collection-filter/collection-filter';
import GridCollectibleItem from './components/grid-collectible-item';
import GridGallery from './components/grid-gallery';
import GridSkeleton from './components/grid-skeleton';
import {
  MobileFilterButton,
  MobileFilterDrawer,
} from './components/mobile-filter-drawer/mobile-filter-drawer';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(discoverLoader, args);
};

export const shouldRevalidate = (args: ShouldRevalidateFunctionArgs) => {
  const currentDetails = args.currentUrl.searchParams.get('details');
  const nextDetails = args.nextUrl.searchParams.get('details');
  const noRevalidate = Boolean(
    (currentDetails && !nextDetails) ||
      (!currentDetails && nextDetails) ||
      (currentDetails && nextDetails && currentDetails === nextDetails),
  );
  if (noRevalidate) return false;
  return true;
};

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  const { t } = data;
  return [{ title: t.meta.title }, { name: 'description', content: t.meta.description }];
};

export default function DiscoverPage() {
  const { collectibles: initialCollectibles, details: initialDetails } =
    useLoaderData<typeof loader>();
  const [isInitialized, setIsInitialized] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [collectibles, setCollectibles] = useState<ClientCollectible[]>([]);
  const [queries, setQueries] = useQueries<{
    orderBy?: OrderBy;
    keyword?: string;
    networks?: Network[];
    categories?: string[];
    collections?: string[];
    details?: string;
  }>();

  // * 초기화
  useEffect(() => {
    if (initialCollectibles instanceof Promise && !isInitialized) {
      initialCollectibles
        .then(({ items, cursor }) => {
          document.startViewTransition(() => {
            setCollectibles(items);
            setCursor(cursor);
            setIsInitialized(true);
          });
        })
        .catch((error) => console.error(error));
    }
  }, [initialCollectibles, isInitialized]);

  // * 쿼리 파라미터가 바뀌면 데이터 초기화
  const reset = () => {
    flushSync(() => {
      setCollectibles([]);
      setCursor(null);
      setIsInitialized(false);
    });
    // 스크롤 최상단으로 이동
    const root = document.getElementById('root');
    root?.scrollTo({ top: 0, behavior: 'instant' });
  };
  useEffect(() => {
    reset();
  }, [
    queries.orderBy,
    queries.keyword,
    queries.networks,
    queries.categories,
    queries.collections,
  ]);

  // * 상세 다이얼로그
  const [details, setDetails] = useState<ClientCollectible | null>(null);
  const [openDetails, setOpenDetails] = useState(false);
  const opened = useRef(false);
  const selectItem = (collectible: ClientCollectible) => {
    setDetails(collectible);
    setOpenDetails(true);
    opened.current = true;
    setQueries((params) => {
      params.set('details', bts(collectible._id));
      return params;
    });
  };
  useEffect(() => {
    if (!openDetails && opened.current) {
      setQueries((params) => {
        params.delete('details');
        return params;
      });
    }
  }, [openDetails]);
  useEffect(() => {
    if (initialDetails) {
      setDetails(initialDetails);
      setOpenDetails(true);
      opened.current = true;
    }
  }, [initialDetails]);
  // 뒤로/앞으로 가기 스택에 따라 상세 다이얼로그 열기/닫기
  const location = useLocation();
  useEffect(() => {
    const query = parseQuery(location.search);
    if (query.details && !openDetails) {
      const collectible = collectibles.find((item) => bts(item._id) === query.details);
      if (collectible) {
        selectItem(collectible);
        setOpenDetails(true);
      }
    } else if (!query.details && openDetails) {
      setOpenDetails(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  // * 무한 스크롤
  const { fetcher, isLoading } = useEasyFetcher<typeof collectiblesLoader>((data) => {
    if (data.message) return console.error(data.message);
    if (data.items?.length > 0) {
      setCollectibles((prev) => [...prev, ...data.items]);
      setCursor(data.cursor || null);
    } else {
      setCursor(null);
    }
  });
  const { observerTarget } = useObserver(
    collectibles,
    () => {
      const query = formatQuery({
        cursor,
        orderBy: queries.orderBy,
        keyword: queries.keyword,
        networks: queries.networks,
        categories: queries.categories,
        collections: queries.collections,
        limit: 30,
      });
      fetcher.load(`/api/collectibles/collectibles?${query}`);
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  const isMobileOrTablet = useMobileOrTabletQuery();

  // ? Debugging
  useEffect(() => {
    // console.log('initialDetails', initialDetails);
    // console.log('details', details);
  }, []);

  return (
    <div className="pb-8">
      <CollectibleHeader>
        <div className="flex w-full flex-wrap items-start justify-between">
          <div className="flex flex-1">
            <CollectionFilter />
          </div>
          {/* 모바일 필터 드로워 버튼 */}
          <div className="hidden items-center gap-3 @4xl:flex @5xl:hidden">
            <CollectibleSearch />
            <MobileFilterButton />
          </div>
          <div className="hidden items-center gap-3 @5xl:flex">
            <CollectibleSearch />
            <CollectibleNetworks />
            <CollectibleOrder />
          </div>
        </div>
        <MobileFilterDrawer />
      </CollectibleHeader>
      <div className="px-4 py-8">
        <GridGallery tabIndex={0}>
          {collectibles.map((item, i) => (
            <GridCollectibleItem
              key={i}
              onClick={() => selectItem(item)}
              collectible={item}
            />
          ))}
          {(!isInitialized || isLoading) &&
            Array.from({ length: 30 }).map((_, i) => <GridSkeleton key={i} />)}
          {cursor && <div ref={observerTarget} />}
        </GridGallery>
        {isMobileOrTablet ? (
          <MobileCollectibleDetails
            open={openDetails}
            onOpenChange={setOpenDetails}
            collectible={details}
          />
        ) : (
          <CollectibleDetails
            open={openDetails}
            onOpenChange={setOpenDetails}
            collectible={details}
          />
        )}
      </div>
    </div>
  );
}
