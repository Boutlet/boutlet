import { useEffect, useState } from 'react';
import { FiPlusCircle } from 'react-icons/fi';

import { Button } from '~/components/ui/button';
import { Sheet, SheetTrigger } from '~/components/ui/sheet';
import useQueries from '~/hooks/use-queries';
import { bts, cn } from '~/lib/utils';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

import useCollectiblesLoaderData from '../../hooks/use-collectibles-loader-data';
import CollectibleSearch from '../collectible-search';
import { MobileFilterButton } from '../mobile-filter-drawer/mobile-filter-drawer';
import FilterSheetContent from './components/filter-sheet-content';
import SelectedCategory from './components/selected-category';
import SelectedCollection from './components/selected-collection';

export default function CollectionFilter() {
  const { t, selectedCollections: initialCollectionFilters } =
    useCollectiblesLoaderData();
  const [isOpen, setIsOpen] = useState(false);
  const [queries, setQueries] = useQueries<{
    categories?: string[];
    collections?: string[];
  }>();
  const [categoryFilters, setCategoryFilters] = useState<string[]>(() => {
    if (Array.isArray(queries.categories)) return queries.categories;
    if (queries.categories) return [queries.categories];
    return [];
  });
  const [collectionFilters, setCollectionFilters] = useState<Collection[]>([]);

  // * 카테고리 필터 현행화
  useEffect(() => {
    if (Array.isArray(queries.categories)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCategoryFilters(queries.categories);
    } else if (queries.categories) {
      setCategoryFilters([queries.categories]);
    } else {
      setCategoryFilters([]);
    }
  }, [queries.categories]);

  // * 컬렉션 필터 초기화
  useEffect(() => {
    if (initialCollectionFilters instanceof Promise) {
      initialCollectionFilters
        .then((data) => setCollectionFilters(data))
        .catch((error) => console.error(error));
    }
  }, [initialCollectionFilters]);

  const setCategoryFilter = (categories: string[]) => {
    setQueries((params) => {
      params.delete('categories');
      categories.forEach((c) => params.append('categories', c));
      return params;
    });
  };

  const setCollectionFilter = (collections: Collection[]) => {
    setQueries((params) => {
      params.delete('collections');
      params.delete('networks'); // 컬렉션 필터 적용시 네트워크 필터 초기화
      collections.forEach((c) => params.append('collections', c.id));
      return params;
    });
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <div className="flex flex-1 flex-col items-start @4xl:flex-row @4xl:gap-3">
        <div className="flex w-full justify-between gap-4 @4xl:w-auto">
          {/* Sheet 오픈 버튼 */}
          <SheetTrigger
            render={(props) => (
              <Button variant="secondary" className="flex items-center gap-2" {...props}>
                <FiPlusCircle />
                {t.words.collections}
              </Button>
            )}
          />
          {/* 모바일 필터 드로워 버튼 */}
          <div className="flex items-center gap-2 @4xl:hidden">
            <CollectibleSearch className="text-xs" />
            <MobileFilterButton />
          </div>
        </div>

        {/* 선택한 필터 */}
        <div
          className={cn('flex flex-1 flex-wrap gap-2', {
            'mt-2 @4xl:mt-0': categoryFilters.length > 0 || collectionFilters.length > 0,
          })}
        >
          {categoryFilters.map((category, i) => (
            <SelectedCategory
              key={i}
              category={category}
              cancel={(c) => {
                setCategoryFilter(categoryFilters.filter((sc) => bts(sc) !== bts(c)));
              }}
              className={cn({ 'w-auto! max-w-full!': collectionFilters.length === 1 })}
            />
          ))}
          {collectionFilters.map((collection, i) => (
            <SelectedCollection
              key={i}
              collection={collection}
              cancel={(c) => {
                setCollectionFilter(collectionFilters.filter((sc) => sc.id !== c.id));
              }}
              className={cn({ 'w-auto! max-w-full!': collectionFilters.length === 1 })}
            />
          ))}
        </div>
      </div>

      <FilterSheetContent
        open={isOpen}
        onOpenChange={setIsOpen}
        categoryFilter={categoryFilters}
        collectionFilter={collectionFilters}
        setCategoryFilter={setCategoryFilter}
        setCollectionFilter={setCollectionFilter}
      />
    </Sheet>
  );
}
