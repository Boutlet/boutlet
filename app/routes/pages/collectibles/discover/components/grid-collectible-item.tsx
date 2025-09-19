import { useMemo } from 'react';

import { CollectibleType, DataSource } from '~/common/constants';
import { Button } from '~/components/ui/button';
import FiatValue from '~/components/ui/fiat-value';
import LazyIframe from '~/components/ui/lazy-iframe';
import LazyImage from '~/components/ui/lazy-image';
import LazyVideo from '~/components/ui/lazy-video';
import { LinkIcon } from '~/components/ui/link-icon';
import NetworkIcon from '~/components/ui/network-icon';
import { useMobileQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';

import type { ClientCollectible } from '../../types/discover';
import useDiscoverLoaderData from '../hooks/use-discover-loader-data';

interface Props {
  collectible: ClientCollectible;
  onClick: () => void;
  className?: string;
}

export default function GridCollectibleItem({ collectible, onClick, className }: Props) {
  const { t } = useDiscoverLoaderData();
  const isMobile = useMobileQuery();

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
              className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @xl:rounded-xl"
            />
          );
        case 'video/webm':
        case 'video/mp4':
          return (
            <LazyVideo
              src={`/content/${collectible.itemId}`}
              className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @xl:rounded-xl"
            />
          );
        case 'image/svg+xml':
        case 'text/html;charset=utf-8':
        case 'text/html':
        default:
          return (
            <LazyIframe
              src={`https://ordiscan.com/content/${collectible.itemId}`}
              className="rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @xl:rounded-xl"
            />
          );
      }
    }
    // NFT인 경우
    let src = '';
    if (isMobile) {
      src =
        collectible.contents[0].smallImage ??
        collectible.contents[0].tinyImage ??
        collectible.contents[0].image;
    } else {
      src =
        collectible.contents[0].mediumImage ??
        collectible.contents[0].smallImage ??
        collectible.contents[0].tinyImage ??
        collectible.contents[0].image;
    }
    return (
      <LazyImage
        src={src}
        alt={collectible.name}
        className="h-auto w-full rounded-l-xl rounded-r-xl rounded-br-none rounded-bl-none select-none @xl:rounded-xl"
      />
    );
  }, [collectible, isMobile]);

  return (
    <Button
      variant="outline"
      onClick={onClick}
      className={cn(
        'hover-visible-aside h-full w-full flex-col gap-0 rounded-xl shadow-sm shadow-border/70 dark:shadow-none',
        'rounded-xl p-0 @xl:p-2 @7xl:p-3',
        'transform border border-transparent transition-[translate,border-color,background-color,box-shadow] duration-150 dark:border-border/60',
        'hover:-translate-y-1 hover:border-border hover:bg-background hover:shadow-lg dark:shadow-none dark:hover:border-ring/50',
        className,
      )}
    >
      <div className="h-auto w-full">
        {Content}
        <aside className="top-4.5 left-4.5 hidden rounded-full bg-foreground/20 p-0.5 d:block">
          <NetworkIcon network={collectible.network} className="text-input/80" />
        </aside>
        <aside className="top-4.5 right-4.5 hidden rounded-full bg-foreground/20 p-0.5 d:block">
          <LinkIcon
            linkName={collectible.contents[0].dataSource}
            className="text-input/80"
          />
        </aside>
      </div>
      <div className="mt-2 w-full self-start px-2 pb-2 text-start @xl:px-1 @xl:pb-0">
        <h3 className="truncate text-sm font-normal @xl:text-base">{collectible.name}</h3>
        {collectible.markets[0] && collectible.markets[0]?.bestListPrice ? (
          <FiatValue
            className="block truncate text-xs font-light text-foreground/70 @xl:text-sm"
            symbolClassName="text-xs"
            value={collectible.markets[0]?.bestListPrice}
            quote={collectible.markets[0]?.bestListQuote}
          />
        ) : (
          <p className="truncate text-xs font-light text-muted-foreground/60 @xl:text-sm">
            {t.words.notForSale}
          </p>
        )}
      </div>
    </Button>
  );
}
