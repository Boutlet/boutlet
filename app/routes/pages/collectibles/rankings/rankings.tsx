import { useEffect, useRef, useState } from 'react';
import { type LoaderFunctionArgs, useLoaderData } from 'react-router';

import {
  type rankingsLoader,
  rankingsPageLoader,
} from '~/.server/controllers/rankings.controller';
import { control } from '~/.server/lib/utils';
import type { OrderBy, Timeframe } from '~/common/constants';
import { ScrollArea } from '~/components/ui/scroll-area';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import { formatQuery } from '~/lib/utils';
import { useCollectionRankingStore } from '~/stores/use-collection-ranking-store';

import type { ClientCollection } from '../types/collections';
import DateRangeToggle from './components/date-range-toggle';
import { useRankingCollectionsColumns } from './components/ranking-collections-columns';
import RankingCollectionsDetail from './components/ranking-collections-detail';
import { RankingCollectionsTable } from './components/ranking-collections-table';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(rankingsPageLoader, args);
};

export default function RankingsPage() {
  const { collections: initialCollections } = useLoaderData<typeof loader>();
  const [isInitialized, setIsInitialized] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [collections, setCollections] = useState<ClientCollection[]>([]);
  const [queries] = useQueries<{ orderBy?: OrderBy; timeframe?: Timeframe }>();
  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const { clearRowSelection } = useCollectionRankingStore();
  const columns = useRankingCollectionsColumns();

  // * 초기화
  useEffect(() => {
    if (!isInitialized) {
      if (initialCollections instanceof Promise) {
        initialCollections
          .then(({ items, cursor }) => {
            setCollections(items);
            setCursor(cursor);
            setIsInitialized(true);
          })
          .catch((error) => console.error(error));
      } else if (initialCollections) {
        // Promise가 아닌 경우 (이미 resolved된 데이터)
        const { items, cursor } = initialCollections;
        setCollections(items);
        setCursor(cursor);
        setIsInitialized(true);
      }
    }
  }, [initialCollections, isInitialized]);

  // ---------------- 무한 스크롤 ----------------
  const { fetcher, isLoading } = useEasyFetcher<typeof rankingsLoader>((data) => {
    if (data.items?.length > 0) {
      setCollections((prev) => [...prev, ...data.items]);
      setCursor(data.cursor || null);
    } else {
      setCursor(null);
    }
  });

  const { observerTarget } = useObserver(
    collections,
    () => {
      const query = formatQuery({
        cursor,
        orderBy: queries.orderBy,
        timeframe: queries.timeframe,
        limit: 30,
      });
      fetcher.load(`/api/collectibles/rankings?${query}`);
    },
    {
      threshold: 1,
      rootMargin: '200px',
      root: scrollViewportRef.current,
    },
  );
  // --------------------------------------------

  // * 타임프레임 변경 시 초기화
  useEffect(() => {
    setIsInitialized(false);
    setCollections([]);
    setCursor(null);
    clearRowSelection();
    scrollViewportRef.current?.scrollTo({ top: 0 });
  }, [queries.timeframe, clearRowSelection]);

  // ? debug
  useEffect(() => {
    // console.log('collections', collections);
  }, [collections]);

  return (
    <div className="flex flex-col p-5">
      <div className="flex">
        <div className="flex-1 space-y-5">
          <div className="flex items-center justify-between pr-5">
            <h2 className="text-2xl font-bold">컬렉션 랭킹</h2>
            <DateRangeToggle />
          </div>
          <ScrollArea
            className="h-[calc(100vh-var(--header-d-h)-36px-20px-40px)] overflow-y-auto bg-transparent"
            ref={scrollViewportRef}
          >
            <RankingCollectionsTable
              columns={columns}
              data={collections}
              isLoading={isLoading}
              isInitialized={isInitialized}
            />
            {cursor && <div ref={observerTarget} />}
          </ScrollArea>
        </div>

        <div className="h-[calc(100vh-var(--header-d-h)-40px)] flex-1 overflow-y-auto rounded-md bg-secondary">
          <RankingCollectionsDetail collections={collections} />
        </div>
      </div>
    </div>
  );
}
