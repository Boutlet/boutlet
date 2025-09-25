import { useEffect, useState } from 'react';
import { type LoaderFunctionArgs, type MetaFunction, useLoaderData } from 'react-router';

import { collectionsPageLoader } from '~/.server/controllers/collections.controller';
import { control } from '~/.server/lib/utils';
import { OrderBy } from '~/common/constants';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useQueries from '~/hooks/use-queries';
import { bts, formatQuery, shuffleArray } from '~/lib/utils';
import type { loader as collectiblesLoader } from '~/routes/apis/collectibles/collectibles';
import type { loader as collectionLoader } from '~/routes/apis/collectibles/collection';

import type { ClientCollection } from '../types/collections';
import type { ClientCollectible } from '../types/discover';
import CollectionHeader from './components/collection-header';
import CollectionInfo from './components/collection-info';
import CollectionItems from './components/collection-items';
import CollectionTicker from './components/collection-ticker';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(collectionsPageLoader, args);
};

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  const { t } = data;
  return [{ title: t.meta.title }, { name: 'description', content: t.meta.description }];
};

export default function CollectionsPage() {
  const {
    t,
    collection,
    trendingCollections: initialTrendingCollections,
  } = useLoaderData<typeof loader>();
  const [isInitialized, setIsInitialized] = useState(false);
  const [trendingCollections, setTrendingCollections] = useState<ClientCollection[]>([]);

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
  const [selected, setSelected] = useState<ClientCollection>(collection);
  const [collectibles, setCollectibles] = useState<ClientCollectible[]>([]);

  // * 컬렉티블 페치
  const { fetcher: collectiblesFetcher, isLoading: isCollectiblesLoading } =
    useEasyFetcher<typeof collectiblesLoader>((data) => {
      if (data.message) return console.error(data.message);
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
        `/api/collectibles/collectibles?collections=${bts(selected._id)}&limit=12&orderBy=trending`,
      );
      if (isInitialized) {
        setQueries((params) => {
          params.set('collection', bts(selected._id));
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
    if (data.message) return console.error(data.message);
    if (data) {
      setSelected(data);
    }
  });

  useEffect(() => {
    if (queries.collection && queries.collection !== bts(selected._id)) {
      collectionFetcher.load(`/api/collectibles/collections/${queries.collection}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries.collection]);

  return (
    <div className="@container flex flex-col overflow-x-hidden pb-4">
      <section className="h-full space-y-10 bg-gradient-to-b from-primary/16 via-primary/8 via-35% to-background to-70% py-10">
        <CollectionTicker collections={trendingCollections} setSelected={setSelected} />
        <BlurFadeIn>
          <BlurFadeInContent
            key={bts(selected._id)}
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
                            collections: [bts(selected._id)],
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
