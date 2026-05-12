import { OrderBy } from '~/common/constants';
import { Button } from '~/components/ui/button';
import ForexAvatar from '~/components/ui/forex-avatar';
import Link from '~/components/ui/link';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { cn, formatQuery } from '~/lib/utils';

import ChangeQuantity from '../elements/markets/change-quantity';
import FiatValue from '../elements/markets/fiat-value';

interface Props {
  ticker: CryptoTicker;
  onClick?: () => void;
  className?: string;
}

export default function GlobalForexItem({ ticker, onClick, className }: Props) {
  const { t } = useRootLoaderData();

  return (
    <Link
      to={{
        pathname: '/markets/crypto',
        search:
          '?' +
          formatQuery({
            orderBy: OrderBy.VOLUME,
            group: 'stablecoin',
          }),
      }}
    >
      <Button
        variant="outline"
        onClick={onClick}
        className={cn(
          'h-full w-full cursor-pointer items-start justify-between gap-0 rounded-xl border bg-muted/40 p-3 transition-all duration-100 hover:bg-muted/90 dark:bg-muted/20 dark:hover:bg-muted/90',
          className,
        )}
      >
        <div className="flex max-w-3/4 items-center gap-2.5">
          <ForexAvatar base={ticker.base} quote={ticker.quote} className="size-8.5!" />
          <div className="shrink truncate text-left">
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
              decimals={4}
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
