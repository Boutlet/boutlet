import { useMemo } from 'react';

import { CollectibleType, OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import { Button } from '~/components/ui/button';
import FiatValue from '~/components/ui/fiat-value';
import LazyIframe from '~/components/ui/lazy-iframe';
import LazyImage from '~/components/ui/lazy-image';
import LazyVideo from '~/components/ui/lazy-video';
import { Link } from '~/components/ui/link';
import useFeedParam from '~/hooks/use-feed-param';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, formatQuery } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';

interface ToolCollectible {
  id: string;
  collectionId: string;
  collectionName: string;
  type: CollectibleType;
  network: Network;
  contract?: string;
  itemId: string;
  contentType?: string;
  image?: string;
  name: string;
  bestListPrice?: number;
  bestListQuote?: string;
}

interface CommandCuratingGalleryProps {
  args: {
    [key: string]: any;
  };
  data?: {
    cursor?: string;
    items: ToolCollectible[];
  };
}

export const CommandCuratingGallery = ({ args, data }: CommandCuratingGalleryProps) => {
  const { t } = useRootLoaderData();
  const isMobileOrTablet = useMobileOrTabletQuery();
  const { closeTab } = useSideBarStore();
  const feed = useFeedParam();

  return (
    <div>
      <section className="@container">
        <div className="grid grid-cols-2 gap-4 @xl:grid-cols-3">
          {data?.items.map((collectible, i) => (
            <CommandCuratingItem
              key={i}
              collectible={collectible}
              onClick={() => (isMobileOrTablet ? closeTab() : null)}
            />
          ))}
        </div>
      </section>
      <div className="mt-3 flex justify-center">
        <Link
          to={{
            pathname: '/collectibles/discover',
            search:
              '?' +
              formatQuery({
                ...(args ? args : {}),
                ...(!args?.orderBy && { orderBy: OrderBy.TRENDING }),
                ...(feed && { feed }),
              }),
          }}
          onClick={() => (isMobileOrTablet ? closeTab() : null)}
        >
          <Button
            variant="outline"
            size="sm"
            className="cursor-pointer bg-background hover:bg-muted/90"
          >
            {t.sideBar.ai.seeAllInDiscover}
          </Button>
        </Link>
      </div>
    </div>
  );
};

interface Props {
  collectible: ToolCollectible;
  onClick: () => void;
  className?: string;
}

export const CommandCuratingItem = ({ collectible, onClick, className }: Props) => {
  const { t } = useRootLoaderData();
  const feed = useFeedParam();

  const Content = useMemo(() => {
    // Ordinals inscription인 경우
    if (collectible.type === CollectibleType.ORDINALS) {
      switch (collectible.contentType) {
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
              className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @md:rounded-xl"
            />
          );
        case 'video/webm':
        case 'video/mp4':
          return (
            <LazyVideo
              src={`/content/${collectible.itemId}`}
              className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @md:rounded-xl"
            />
          );
        case 'image/svg+xml':
        case 'text/html;charset=utf-8':
        case 'text/html':
        default:
          return (
            <LazyIframe
              src={`https://ordiscan.com/content/${collectible.itemId}`}
              className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @md:rounded-xl"
            />
          );
      }
    }
    // NFT인 경우
    return (
      <LazyImage
        src={collectible.image}
        alt={collectible.name}
        className="h-auto w-full rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @md:rounded-xl"
      />
    );
  }, [collectible]);

  return (
    <Link
      to={{
        pathname: '/collectibles/discover',
        search:
          '?' +
          formatQuery({
            collections: [collectible.collectionId],
            orderBy: OrderBy.TRENDING,
            details: collectible.id,
            ...(feed && { feed }),
          }),
      }}
    >
      <Button
        variant="outline"
        onClick={onClick}
        className={cn(
          'h-full w-full cursor-pointer flex-col items-start gap-0 rounded-xl border-1 bg-background transition-all duration-100 hover:bg-muted/90',
          'p-0 @md:p-2 @lg:p-3',
          className,
        )}
      >
        <div>{Content}</div>
        <div className="mt-2 w-full self-start px-2 pb-2 text-start @md:px-1 @md:pb-0">
          <h3 className="truncate text-sm font-normal @xl:text-base">
            {collectible.name}
          </h3>
          {collectible.bestListPrice > 0 ? (
            <FiatValue
              className="block truncate text-xs font-light text-foreground/70 @xl:text-sm"
              symbolClassName="text-xs"
              value={collectible.bestListPrice}
              quote={collectible.bestListQuote}
            />
          ) : (
            <p className="truncate text-xs font-light text-muted-foreground/60 @xl:text-sm">
              {t.words.notForSale}
            </p>
          )}
        </div>
      </Button>
    </Link>
  );
};
