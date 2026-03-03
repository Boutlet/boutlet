import { useEffect, useState } from 'react';
import { type MetaFunction, useLoaderData } from 'react-router';

import { collectionsPageLoader } from '~/.server/controllers/collectibles/collections.controller';
import { OrderBy } from '~/common/constants';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Button } from '~/components/ui/button';
import Link from '~/components/ui/link';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useQueries from '~/hooks/use-queries';
import { mergeMeta } from '~/lib/meta';
import { formatQuery, shuffleArray } from '~/lib/utils';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';
import type { loader as collectiblesLoader } from '~/routes/apis/collectibles/collectibles';
import type { loader as collectionLoader } from '~/routes/apis/collectibles/collection';

import CollectionHeader from './components/collection-header';
import CollectionInfo from './components/collection-info';
import CollectionItems from './components/collection-items';
import CollectionTicker from './components/collection-ticker';

export const loader = collectionsPageLoader;

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function CollectionsPage() {
  const {
    t,
    collection,
    trendingCollections: initialTrendingCollections,
  } = useLoaderData<typeof loader>();
  const [isInitialized, setIsInitialized] = useState(false);
  const [trendingCollections, setTrendingCollections] = useState<Collection[]>([]);

  // * 초기화
  useEffect(() => {
    if (initialTrendingCollections instanceof Promise && !isInitialized) {
      initialTrendingCollections
        .then(({ items }) => {
          setTrendingCollections(shuffleArray(items));
          setIsInitialized(true);
        })
        .catch((error) => console.error(error));
    }
  }, [initialTrendingCollections, isInitialized]);

  // * 티커 컬렉션 선택
  const [queries, setQueries] = useQueries<{ collection?: string }>();
  const [selected, setSelected] = useState<typeof collection>(collection);
  const [collectibles, setCollectibles] = useState<Collectible[]>([]);

  // * 컬렉티블 페치
  const { fetcher: collectiblesFetcher, isLoading: isCollectiblesLoading } =
    useEasyFetcher<typeof collectiblesLoader>((data) => {
      if ('error' in data) return console.error(data.error.message);
      if (data.items && data.items.length > 0) {
        setCollectibles(data.items);
      } else {
        setCollectibles([]);
      }
    });
  useEffect(() => {
    if (selected) {
      setCollectibles([]);
      collectiblesFetcher.load(
        `/api/collectibles/collectibles?collections=${selected.id}&limit=12&orderBy=trending`,
      );
      if (isInitialized) {
        setQueries((params) => {
          params.set('collection', selected.id);
          return params;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  // * 컬렉션 페치
  const { fetcher: collectionFetcher, isLoading: isCollectionLoading } = useEasyFetcher<
    typeof collectionLoader
  >((data) => {
    if ('error' in data) return console.error(data.error.message);
    if (data) {
      setSelected(data);
    }
  });

  useEffect(() => {
    if (queries.collection && queries.collection !== selected.id) {
      collectionFetcher.load(`/api/collectibles/collections/${queries.collection}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries.collection]);

  return (
    <div className="@container flex flex-col overflow-x-hidden pb-4">
      <section className="h-full space-y-10 bg-linear-to-b from-primary/16 via-primary/8 via-35% to-background to-70% py-10">
        <CollectionTicker collections={trendingCollections} setSelected={setSelected} />
        <BlurFadeIn>
          <BlurFadeInContent
            key={selected.id}
            opacityDuration={0.35}
            filterDuration={0.42}
          >
            <div className="w-full space-y-8 px-4 pt-4 pb-8 @3xl:px-8 @3xl:pt-10 @5xl:px-15 @7xl:px-20">
              {/* 내용 */}
              <div className="grid grid-cols-1 gap-12 @3xl:grid-cols-2 @5xl:gap-18">
                <div className="space-y-8 @3xl:flex-1 @3xl:space-y-12">
                  <CollectionHeader collection={selected} />
                  <CollectionInfo collection={selected} />
                </div>
                <div className="flex flex-col gap-4 @3xl:flex-1">
                  <div className="w-full self-end @6xl:w-auto">
                    <CollectionItems
                      collection={selected}
                      collectibles={collectibles}
                      isLoading={isCollectiblesLoading || isCollectionLoading}
                    />
                  </div>
                  <div className="flex justify-center d:hidden">
                    <Link
                      to={{
                        pathname: '/collectibles/discover',
                        search:
                          '?' +
                          formatQuery({
                            orderBy: OrderBy.TRENDING,
                            collections: [selected.id],
                          }),
                      }}
                    >
                      <Button variant="outline">{t.sideBar.ai.seeAllInDiscover}</Button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </BlurFadeInContent>
        </BlurFadeIn>
      </section>
    </div>
  );
}
