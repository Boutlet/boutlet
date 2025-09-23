/* eslint-disable react/jsx-indent */
import { motion } from 'motion/react';
import { useMemo } from 'react';

import { CollectibleType, DataSource, OrderBy } from '~/common/constants';
import { Button } from '~/components/ui/button';
import LazyIframe from '~/components/ui/lazy-iframe';
import LazyImage from '~/components/ui/lazy-image';
import LazyVideo from '~/components/ui/lazy-video';
import { Link } from '~/components/ui/link';
import { Skeleton } from '~/components/ui/skeleton';
import useFeedParam from '~/hooks/use-feed-param';
import { bts, formatQuery } from '~/lib/utils';

import type { ClientCollection } from '../../types/collections';
import type { ClientCollectible } from '../../types/discover';
import useCollectionsLoaderData from '../hooks/use-collections-loader-data';

interface CollectionItemsProps {
  collection: ClientCollection;
  collectibles: ClientCollectible[];
  isLoading: boolean;
}

export default function CollectionItems({
  collection,
  collectibles,
  isLoading,
}: CollectionItemsProps) {
  const { t } = useCollectionsLoaderData();
  const feed = useFeedParam();

  return (
    <motion.div
      className="relative grid w-full grid-cols-2 gap-5 @6xl:w-[440px]"
      initial="hideInfo"
      whileHover="showInfo"
    >
      {isLoading
        ? Array.from({ length: 4 }).map((_, i) => (
            <Skeleton
              key={i}
              className="aspect-1/1 h-auto w-full rounded-sm bg-foreground/7"
            />
          ))
        : collectibles
            .slice(0, 4)
            .map((collectible, i) => (
              <GridCollectibleItem key={i} collectible={collectible} />
            ))}
      <motion.div
        className="absolute top-0 left-0 flex h-full w-full items-center justify-center"
        variants={{
          hideInfo: { opacity: 0, scale: 1.13 },
          showInfo: { opacity: 1, scale: 1 },
        }}
        transition={{ duration: 0.2 }}
      >
        <Link
          to={`/collectibles/discover?${formatQuery({
            orderBy: OrderBy.TRENDING,
            collections: [bts(collection._id)],
            ...(feed && { feed }),
          })}`}
        >
          <Button size="lg" className="cursor-pointer" variant="secondary">
            {t.sideBar.ai.seeAllInDiscover}
          </Button>
        </Link>
      </motion.div>
    </motion.div>
  );
}

interface CollectibleItemProps {
  collectible: ClientCollectible;
}

const GridCollectibleItem = ({ collectible }: CollectibleItemProps) => {
  // * 리소스 렌더링
  const Content = useMemo(() => {
    // Ordinals inscription인 경우
    if (collectible.type === CollectibleType.ORDINALS) {
      const content = collectible.contents.find(
        (c) => c.dataSource === DataSource.ORDINALS,
      );
      if (!content) {
        return null; // Fallback UI element if no matching content is found
      }
      switch (content.contentType) {
        case 'image/webp':
        case 'image/png':
        case 'image/jpg':
        case 'image/jpeg':
        case 'image/jpeg;charset=utf-8':
        case 'image/avif':
        case 'image/gif':
          return (
            <LazyImage
              src={`/content/${collectible.itemId}`}
              alt={collectible.itemId}
              className="rounded-sm select-none"
            />
          );
        case 'video/webm':
        case 'video/mp4':
          return (
            <LazyVideo
              src={`/content/${collectible.itemId}`}
              className="rounded-sm select-none"
            />
          );
        case 'image/svg+xml':
        case 'text/html;charset=utf-8':
        case 'text/html':
        default:
          return (
            <LazyIframe
              src={`https://ordiscan.com/content/${collectible.itemId}`}
              className="rounded-sm select-none"
            />
          );
      }
    }
    // NFT인 경우
    const src =
      collectible.contents[0].mediumImage ??
      collectible.contents[0].smallImage ??
      collectible.contents[0].tinyImage ??
      collectible.contents[0].image;
    return (
      <LazyImage
        src={src}
        alt={collectible.name}
        className="h-auto w-full rounded-sm select-none"
      />
    );
  }, [collectible]);

  return (
    <motion.div
      className="h-auto w-full"
      variants={{
        hideInfo: { scale: 1, filter: 'blur(0px)', opacity: 1 },
        showInfo: { scale: 0.97, filter: 'blur(7px)', opacity: 0.35 },
      }}
      transition={{ duration: 0.2 }}
    >
      {Content}
    </motion.div>
  );
};
