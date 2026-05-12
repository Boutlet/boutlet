import QuoteValue from '~/components/elements/markets/quote-value';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import Link from '~/components/ui/link';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, formatQuery, toComma } from '~/lib/utils';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

import FiatValue from '../elements/markets/fiat-value';

interface Props {
  collection: Collection;
  onClick?: () => void;
  className?: string;
}

export const GlobalCollectionItem = ({ collection, onClick, className }: Props) => {
  const { t } = useRootLoaderData();

  return (
    <Link
      to={{
        pathname: '/collectibles/collections',
        search:
          '?' +
          formatQuery({
            collection: collection.id,
          }),
      }}
    >
      <Button
        variant="outline"
        onClick={onClick}
        className={cn(
          'flex h-full w-full cursor-pointer flex-row items-center gap-2.5 rounded-xl border bg-muted/40 p-3 transition-all duration-100 hover:bg-muted/90 md:gap-3 md:p-4 dark:bg-muted/20 dark:hover:bg-muted/90',
          className,
        )}
      >
        <Avatar
          size="md"
          src={collection.avatar}
          alt={collection.name}
          fallback={collection.name.substring(0, 2).toUpperCase()}
        />
        <div className="shrink grow space-y-1 overflow-hidden text-left">
          <p className="truncate overflow-hidden text-base font-semibold whitespace-nowrap">
            {collection.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {toComma(collection.totalSupply)}
            {t.words.items}
          </p>
        </div>
        {collection.stats[0] && (
          <div>
            <p className="text-right text-xs text-muted-foreground">{t.orderBy.volume}</p>
            <div className="inline-block text-right">
              <FiatValue
                className="block truncate text-sm leading-5 font-medium text-foreground"
                symbolClassName="text-xs"
                value={collection.stats[0].volume24h}
                quote={collection.stats[0].quote}
              />
              <QuoteValue
                className="block truncate text-xs font-normal text-secondary-foreground"
                symbolClassName="text-xs"
                value={collection.stats[0].volume24h}
                quote={collection.stats[0].quote}
                maxDecimals={4}
              />
            </div>
          </div>
        )}
      </Button>
    </Link>
  );
};
