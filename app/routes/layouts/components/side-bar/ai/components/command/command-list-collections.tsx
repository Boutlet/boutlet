import { useMemo } from 'react';

import { CollectibleType, OrderBy, Timeframe } from '~/common/constants';
import type { Network } from '~/common/network';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import FiatValue from '~/components/ui/fiat-value';
import { Link } from '~/components/ui/link';
import QuoteValue from '~/components/ui/quote-value';
import useFeedParam from '~/hooks/use-feed-param';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, formatQuery, toComma } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';

interface ToolCollection {
  id: string;
  types: CollectibleType[];
  networks: Network[];
  name: string;
  totalSupply: number;
  categories: string[];
  avatar?: string;
  quote?: string;
  floorPrice?: number;
  volume24h?: number;
  volume7d?: number;
  volume30d?: number;
  sales24h?: number;
  sales7d?: number;
  sales30d?: number;
}

interface CommandListCollectionProps {
  args: {
    [key: string]: any;
  };
  data?: {
    cursor?: string;
    items: ToolCollection[];
  };
}

export const CommandListCollection = ({ args, data }: CommandListCollectionProps) => {
  const orderBy = args?.orderBy || OrderBy.TRENDING;
  const timeframe = args?.timeframe || Timeframe.THIRTY_DAYS;
  const isMobileOrTablet = useMobileOrTabletQuery();
  const { closeTab } = useSideBarStore();

  return (
    <div>
      <section className="@container">
        <div className="grid grid-cols-1 gap-3">
          {data?.items.map((collection, i) => (
            <CommandCuratingItem
              key={i}
              orderBy={orderBy}
              timeframe={timeframe}
              collection={collection}
              onClick={() => (isMobileOrTablet ? closeTab() : null)}
            />
          ))}
        </div>
      </section>
    </div>
  );
};

interface Props {
  orderBy: OrderBy;
  timeframe: Timeframe;
  collection: ToolCollection;
  onClick: () => void;
  className?: string;
}

export const CommandCuratingItem = ({
  orderBy,
  timeframe,
  collection,
  onClick,
  className,
}: Props) => {
  const { t } = useRootLoaderData();
  const feed = useFeedParam();
  const statInfo = useMemo(() => {
    switch (orderBy) {
      case OrderBy.FLOOR_PRICE: {
        return {
          label: t.orderBy['floor-price'],
          value: (
            <div className="inline-block text-right">
              <FiatValue
                className="block truncate text-sm leading-5 font-normal text-foreground"
                symbolClassName="text-xs"
                value={collection.floorPrice}
                quote={collection.quote}
              />
              <QuoteValue
                className="block truncate text-xs font-normal text-secondary-foreground"
                symbolClassName="text-xs"
                value={collection.floorPrice}
                quote={collection.quote}
              />
            </div>
          ),
        };
      }
      case OrderBy.SALES: {
        let salesStat = collection.sales30d;
        switch (timeframe) {
          case Timeframe.ONE_DAY:
            salesStat = collection.sales24h;
            break;
          case Timeframe.SEVEN_DAYS:
            salesStat = collection.sales7d;
            break;
        }
        return {
          label: t.orderBy.sales,
          value: <p className="mt-0.5 text-right">{toComma(salesStat, 0)}</p>,
        };
      }
      case OrderBy.TRENDING:
      case OrderBy.VOLUME:
      default: {
        let volumeStat = collection.volume30d;
        switch (timeframe) {
          case Timeframe.ONE_DAY:
            volumeStat = collection.volume24h;
            break;
          case Timeframe.SEVEN_DAYS:
            volumeStat = collection.volume7d;
            break;
        }
        return {
          label: t.orderBy.volume,
          value: (
            <div className="inline-block text-right">
              <FiatValue
                className="block truncate text-base leading-4 font-normal text-foreground"
                symbolClassName="text-sm"
                value={volumeStat}
                quote={collection.quote}
              />
              <QuoteValue
                className="block truncate text-sm font-normal text-secondary-foreground"
                symbolClassName="text-xs"
                value={volumeStat}
                quote={collection.quote}
              />
            </div>
          ),
        };
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderBy]);

  return (
    <Link
      to={{
        pathname: '/collectibles/collections',
        search:
          '?' +
          formatQuery({
            collection: collection.id,
            ...(feed && { feed }),
          }),
      }}
    >
      <Button
        variant="outline"
        onClick={onClick}
        className={cn(
          'flex h-full w-full cursor-pointer flex-row items-center gap-4 rounded-xl border-1 bg-background p-4 transition-all duration-100 hover:bg-muted/90',
          className,
        )}
      >
        <Avatar
          size="sm"
          src={collection.avatar}
          alt={collection.name}
          fallback={collection.name.substring(0, 2).toUpperCase()}
        />
        <div className="shrink-1 grow-1 space-y-0.5 overflow-hidden text-left">
          <p className="truncate overflow-hidden text-base font-semibold whitespace-nowrap">
            {collection.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {toComma(collection.totalSupply)}
            {t.words.items}
          </p>
        </div>
        <div>
          <p className="text-right text-xs text-muted-foreground">{statInfo.label}</p>
          {statInfo.value}
        </div>
      </Button>
    </Link>
  );
};
