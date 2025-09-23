import { OrderBy } from '~/common/constants';
import { Button } from '~/components/ui/button';
import ChangeQuantity from '~/components/ui/change-quantity';
import FiatValue from '~/components/ui/fiat-value';
import ForexAvatar from '~/components/ui/forex-avatar';
import { Link } from '~/components/ui/link';
import useFeedParam from '~/hooks/use-feed-param';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, formatQuery } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

interface Props {
  ticker: ClientTicker;
  onClick?: () => void;
  className?: string;
}

export default function GlobalForexItem({ ticker, onClick, className }: Props) {
  const { t } = useRootLoaderData();
  const feed = useFeedParam();

  return (
    <Link
      to={{
        pathname: '/markets/crypto',
        search:
          '?' +
          formatQuery({
            orderBy: OrderBy.VOLUME,
            group: 'stablecoin',
            ...(feed && { feed }),
          }),
      }}
    >
      <Button
        variant="outline"
        onClick={onClick}
        className={cn(
          'h-full w-full cursor-pointer items-start justify-between gap-0 rounded-xl border-1 bg-muted/40 p-3 transition-all duration-100 hover:bg-muted/90 dark:bg-muted/20 dark:hover:bg-muted/90',
          className,
        )}
      >
        <div className="flex max-w-3/4 items-center gap-2.5">
          <ForexAvatar base={ticker.base} quote={ticker.quote} className="size-8.5!" />
          <div className="shrink-1 truncate text-left">
            <h3 className="mb-[2px] truncate text-sm font-medium tracking-tight">
              {`${ticker.base}/${ticker.quote} ${t.words.forex}`}
            </h3>
            <p className="text-xs text-muted-foreground">{ticker.base}</p>
          </div>
        </div>
        <div>
          <div className="flex flex-col items-end">
            <FiatValue
              className="block truncate text-sm leading-5 font-medium text-foreground"
              symbolClassName="text-xs"
              value={ticker.lastPrice}
              quote={ticker.quote}
              priceScale={10000}
            />
            <ChangeQuantity
              className="mt-[2px]"
              lastPriceChange={ticker.lastPriceChange}
              maxDecimals={5}
            />
          </div>
        </div>
      </Button>
    </Link>
  );
}
