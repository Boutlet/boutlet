import { useEffect, useMemo, useRef, useState } from 'react';

import { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import SearchInput from '~/components/ui/search-input';
import { SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { useDebounce } from '~/hooks/use-debounce';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useObserver from '~/hooks/use-observer';
import { bts, cn, formatQuery } from '~/lib/utils';
import type { loader as collectionLoader } from '~/routes/apis/collectibles/rankings';
import useDiscoverLoaderData from '~/routes/pages/collectibles/discover/hooks/use-discover-loader-data';
import type { ClientCollection } from '~/routes/pages/collectibles/types/collections';

import { COLLECTIBLE_CATEGORIES } from '../data/collectible-categories';
import CategoryItem from './category-item';
import CollectionItem from './collection-item';
import CollectionNetwork from './collection-network';
import FilterSkeleton from './filter-skeleton';
import SelectedCategory from './selected-category';
import SelectedCollection from './selected-collection';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryFilter: string[];
  collectionFilter: ClientCollection[];
  setCategoryFilter: (categories: string[]) => void;
  setCollectionFilter: (collections: ClientCollection[]) => void;
}

export default function FilterSheetContent({
  open,
  onOpenChange,
  categoryFilter,
  collectionFilter,
  setCategoryFilter,
  setCollectionFilter,
}: Props) {
  const { t, trendingCollections: initialTrendingCollections } = useDiscoverLoaderData();
  const [trendingCollections, setTrendingCollections] = useState<ClientCollection[]>([]);
  const [trendingCollectionsCursor, setTrendingCollectionsCursor] = useState<
    string | null
  >(null);
  const [collections, setCollections] = useState<ClientCollection[]>([]);
  const [text, setText] = useState('');
  const debounced = useDebounce(text, 300);
  const [network, setNetwork] = useState<Network | null>(null);

  // * 초기화
  useEffect(() => {
    if (initialTrendingCollections instanceof Promise) {
      initialTrendingCollections
        .then((data) => {
          setTrendingCollections(data.items);
          setTrendingCollectionsCursor(data.cursor ?? null);
        })
        .catch((error) => console.error(error));
    }
  }, [initialTrendingCollections]);

  // * 카테고리 선택
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const handleCategoryClick = (category: string) => {
    setSelectedCategories((prev) => (prev.includes(category) ? [] : [category]));
  };

  // * 컬렉션 선택
  const [selectedCollections, setSelectedCollections] = useState<ClientCollection[]>([]);
  const handleCollectionClick = (collection: ClientCollection) => {
    if (selectedCollections.some((c) => c.slug === collection.slug)) {
      setSelectedCollections(
        selectedCollections.filter((c) => c.slug !== collection.slug),
      );
    } else {
      setSelectedCollections([...selectedCollections, collection]);
    }
  };

  // * 스크롤 영역 키 (리렌더링 용)
  const scrollAreaKey = useMemo(() => {
    return `${selectedCategories.join(',')}-${selectedCollections.map((c) => c.slug).join(',')}`;
  }, [selectedCategories, selectedCollections]);

  // * 컬렉션 검색
  const collectionListRef = useRef<HTMLDivElement>(null);
  const { fetcher, isLoading } = useEasyFetcher<typeof collectionLoader>((data) => {
    if (selectedCategories.length === 0 && !debounced && !network) {
      setCollections(trendingCollections);
      setCursor(trendingCollectionsCursor);
      collectionListRef.current?.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (data.message) return console.error(data.message);
    if (data.items) {
      setCollections(data.items);
      collectionListRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    }
    setCursor(data.cursor ?? null);
  });
  useEffect(() => {
    setCollections([]);
    if (selectedCategories.length > 0 || debounced || network) {
      const query = formatQuery({
        keyword: debounced,
        categories: selectedCategories,
        limit: 15,
        orderBy: OrderBy.TRENDING,
        ...(network && { networks: [network] }),
      });
      fetcher.load(`/api/collectibles/collections?${query}`);
    } else {
      setCollections(trendingCollections);
      setCursor(trendingCollectionsCursor);
      collectionListRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategories, debounced, network]);

  // * 무한 스크롤
  const [cursor, setCursor] = useState<string | null>(null);
  const { fetcher: moreFetcher, isLoading: isMoreLoading } = useEasyFetcher<
    typeof collectionLoader
  >((data) => {
    if (data.message) return console.error(data.message);
    if (data.items) {
      setCollections((prev) => [...prev, ...data.items]);
    }
    setCursor(data.cursor ?? null);
  });
  const { observerTarget } = useObserver(
    collections,
    () => {
      if (!cursor) return;
      moreFetcher.load(
        `/api/collectibles/collections?${formatQuery({
          cursor,
          categories: selectedCategories,
          limit: 15,
          orderBy: OrderBy.TRENDING,
          ...(debounced && { keyword: debounced }),
          ...(network && { networks: [network] }),
        })}`,
      );
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // * 필터 적용
  const setFilter = () => {
    if (selectedCollections.length === 0) {
      setCategoryFilter(selectedCategories);
    } else {
      setCategoryFilter([]);
    }
    setCollectionFilter(selectedCollections);
    onOpenChange(false);
  };

  // * 닫기 시 초기화
  useEffect(() => {
    if (!open) {
      setText('');
      setNetwork(null);
      setCollections([]);
      setCursor(null);
    } else {
      setCollections(trendingCollections);
      setCursor(trendingCollectionsCursor);
      setSelectedCategories(categoryFilter);
      setSelectedCollections(collectionFilter.map((c) => ({ ...c, _id: bts(c._id) })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // ? Debug
  useEffect(() => {
    // console.log('cursor:', cursor);
    // console.log('collections', collections.length);
  }, [collections]);

  return (
    <SheetContent className="flex h-full max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] flex-col justify-between gap-5 p-6 t:max-w-[480px]!">
      <div>
        <SheetTitle>{t.collectionFilter.heading}</SheetTitle>
        <SheetDescription className="hidden t:block">
          {t.collectionFilter.description}
        </SheetDescription>
      </div>
      <div className="flex gap-2 overflow-x-scroll t:flex-wrap t:overflow-x-auto">
        {COLLECTIBLE_CATEGORIES.map((category) => (
          <CategoryItem
            key={category}
            category={category}
            toggleSelect={handleCategoryClick}
            selected={selectedCategories.includes(category)}
          />
        ))}
      </div>
      <div className="flex gap-2">
        <SearchInput
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.collectionFilter.searchPlaceholder}
        />
        <CollectionNetwork network={network} setNetwork={setNetwork} />
      </div>
      <ScrollArea
        ref={collectionListRef}
        className={cn(
          'relative h-[calc(100dvh-400px)] w-full shrink-1 grow-1 p-2 t:h-[calc(100vh-500px)]',
          'before:pointer-events-none before:absolute before:inset-0 before:z-[-1] before:rounded-xl before:bg-muted/80 before:content-[""]',
        )}
      >
        <div className="flex flex-col gap-4">
          {isLoading &&
            Array.from({ length: 15 }).map((_, i) => <FilterSkeleton key={i} />)}
          {collections.map((collection, i) => (
            <CollectionItem
              key={i}
              collection={collection}
              toggleSelect={handleCollectionClick}
              selected={selectedCollections.some((c) => c.slug === collection.slug)}
            />
          ))}
          {isMoreLoading &&
            Array.from({ length: 15 }).map((_, i) => <FilterSkeleton key={i} />)}
          {!isMoreLoading && cursor && <div ref={observerTarget} />}
        </div>
      </ScrollArea>

      <SheetTitle className="hidden t:block">
        {selectedCollections.length > 0
          ? t.collectionFilter.selectedCollections
          : t.collectionFilter.selectedCategory}
      </SheetTitle>
      <ScrollArea key={scrollAreaKey} orientation="horizontal" className="h-12 w-full">
        <div className="flex gap-2">
          {selectedCollections.length === 0 &&
            selectedCategories.map((category) => (
              <SelectedCategory
                key={category}
                category={category}
                cancel={(c) =>
                  setSelectedCategories(selectedCategories.filter((sc) => sc !== c))
                }
              />
            ))}
          {selectedCollections.map((collection) => (
            <SelectedCollection
              key={collection.slug}
              collection={collection}
              cancel={(c) =>
                setSelectedCollections(
                  selectedCollections.filter((sc) => sc._id !== c._id),
                )
              }
            />
          ))}
        </div>
      </ScrollArea>
      <div className="mt-0 flex gap-4 t:mt-4">
        <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
          {t.words.cancel}
        </Button>
        <Button variant="primary" className="flex-1" onClick={setFilter}>
          {t.words.apply}
        </Button>
      </div>
    </SheetContent>
  );
}
