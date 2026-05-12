import { useMemo } from 'react';

import { OrderBy } from '~/common/constants';
import { Button } from '~/components/ui/button';
import LazyImage from '~/components/ui/lazy-image';
import Link from '~/components/ui/link';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, formatQuery } from '~/lib/utils';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';

import FiatValue from '../elements/markets/fiat-value';

interface Props {
  orderBy: OrderBy;
  collectible: Collectible;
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

  const Content = useMemo(() => {
    // ? deprecated
    // Ordinals inscription인 경우
    // if (collectible.type === CollectibleType.ORDINALS) {
    //   switch (collectible.contentType) {
    //     case 'image/webp':
    //     case 'image/png':
    //     case 'image/jpg':
    //     case 'image/jpeg':
    //     case 'image/jpeg;charset=utf-8':
    //     case 'image/avif':
    //     case 'image/gif':
    //       return (
    //         <LazyImage
    //           src={`/content/${collectible.itemId}`}
    //           alt={collectible.itemId}
    //           className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @md:rounded-xl"
    //         />
    //       );
    //     case 'video/webm':
    //     case 'video/mp4':
    //       return (
    //         <LazyVideo
    //           src={`/content/${collectible.itemId}`}
    //           className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @md:rounded-xl"
    //         />
    //       );
    //     case 'image/svg+xml':
    //     case 'text/html;charset=utf-8':
    //     case 'text/html':
    //     default:
    //       return (
    //         <LazyIframe
    //           src={`https://ordiscan.com/content/${collectible.itemId}`}
    //           className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @md:rounded-xl"
    //         />
    //       );
    //   }
    // }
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
        pathname: '/collectibles/nfts',
        search:
          '?' +
          formatQuery({
            collections: [collectible.collection.id],
            orderBy,
            details: collectible.id,
          }),
      }}
    >
      <Button
        variant="outline"
        onClick={onClick}
        className={cn(
          'h-full w-full cursor-pointer flex-col items-start gap-0 rounded-xl border bg-muted/40 transition-all duration-100 hover:bg-muted/90 dark:bg-muted/20 dark:hover:bg-muted/90',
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
