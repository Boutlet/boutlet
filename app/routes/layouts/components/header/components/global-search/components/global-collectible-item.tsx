import { useMemo } from 'react';

import { CollectibleType, OrderBy } from '~/common/constants';
import { Button } from '~/components/ui/button';
import FiatValue from '~/components/ui/fiat-value';
import LazyIframe from '~/components/ui/lazy-iframe';
import LazyImage from '~/components/ui/lazy-image';
import LazyVideo from '~/components/ui/lazy-video';
import { Link } from '~/components/ui/link';
import useFeedParam from '~/hooks/use-feed-param';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { bts, cn, formatQuery } from '~/lib/utils';
import type { ClientCollectible } from '~/routes/pages/collectibles/types/discover';

interface Props {
  orderBy: OrderBy;
  collectible: ClientCollectible;
  onClick: () => void;
  className?: string;
}

export const GlobalCollectibleItem = ({
  orderBy,
  collectible,
  onClick,
  className,
}: Props) => {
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
    const src =
      collectible.contents[0].mediumImage ??
      collectible.contents[0].smallImage ??
      collectible.contents[0].tinyImage ??
      collectible.contents[0].image;
    return (
      <LazyImage
        src={src}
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
            collections: [bts(collectible.collection)],
            orderBy,
            details: bts(collectible._id),
            ...(feed && { feed }),
          }),
      }}
    >
      <Button
        variant="outline"
        onClick={onClick}
        className={cn(
          'h-full w-full cursor-pointer flex-col items-start gap-0 rounded-xl border-1 bg-muted/40 transition-all duration-100 hover:bg-muted/90 dark:bg-muted/20 dark:hover:bg-muted/90',
          'p-0 @md:p-2 @lg:p-3',
          className,
        )}
      >
        <div>{Content}</div>
        <div className="mt-2 w-full self-start px-2 pb-2 text-start @md:px-1 @md:pb-0">
          <h3 className="truncate text-sm font-normal">{collectible.name}</h3>
          {collectible.markets[0] && collectible.markets[0]?.bestListPrice ? (
            <FiatValue
              className="block truncate text-xs font-medium text-foreground"
              symbolClassName="text-xs"
              value={collectible.markets[0]?.bestListPrice}
              quote={collectible.markets[0]?.bestListQuote}
            />
          ) : (
            <p className="truncate text-xs font-light text-muted-foreground/60">
              {t.words.notForSale}
            </p>
          )}
        </div>
      </Button>
    </Link>
  );
};
