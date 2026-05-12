import { Language } from '~/common/config';
import { OrderBy } from '~/common/constants';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import Link from '~/components/ui/link';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { useLanguage } from '~/hooks/use-language';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { cn, formatQuery } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import ChangeQuantity from '../elements/markets/change-quantity';
import FiatValue from '../elements/markets/fiat-value';

interface Props {
  orderBy: OrderBy;
  crypto: CryptoAsset;
  ticker?: CryptoTicker;
  onClick?: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}

export default function GlobalStableItem({
  orderBy,
  crypto,
  ticker,
  onClick,
  className,
}: Props) {
  const [language] = useLanguage();
  const name =
    language === 'en'
      ? crypto.name || 'Unknown'
      : language === 'ko'
        ? crypto.nameI18n?.ko || crypto.name || 'Unknown'
        : crypto.nameI18n?.ja || crypto.name || 'Unknown';

  return (
    <Link
      to={{
        pathname: '/data-hub/crypto',
        search:
          '?' +
          formatQuery({
            orderBy,
            symbol: crypto.symbol,
          }),
      }}
    >
      <Button
        variant="outline"
        onClick={onClick}
        className={cn(
          'h-full w-full cursor-pointer items-start justify-between gap-1 rounded-xl border bg-muted/40 p-3 transition-all duration-100 hover:bg-muted/90 dark:bg-muted/20 dark:hover:bg-muted/90',
          className,
        )}
      >
        <div className="flex max-w-3/4 items-center gap-2.5 overflow-hidden">
          {crypto.logoSvg ? (
            <SvgRenderer
              svg={crypto.logoSvg}
              className="size-8.5 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
            />
          ) : (
            <Avatar
              src={crypto.logo.small}
              fallback={crypto.symbol.substring(0, 2)}
              className="size-8.5! shrink-0"
            />
          )}
          <div className="shrink truncate text-left">
            <h3
              className={cn('mb-0.5 truncate text-sm font-medium tracking-tight', {
                'tracking-tighter':
                  language === Language.KO
                    ? name.length > 6 && name.length < 10
                    : name.length > 8 && name.length < 12,
                'tracking-[-1px]':
                  language === Language.KO ? name.length >= 10 : name.length >= 12,
              })}
            >
              {name}
            </h3>
            <p className="text-xs text-muted-foreground">{crypto.symbol}</p>
          </div>
        </div>
        <div>
          <div className="flex flex-col items-end">
            <FiatValue
              className="block truncate text-sm leading-5 font-medium text-foreground"
              symbolClassName="text-xs"
              value={ticker?.lastPrice ?? crypto.stats?.price ?? 0}
              quote={ticker?.quote || 'USD'}
              decimals={crypto.stats?.extra?.display?.selectedPriceDecimals}
            />
            <ChangeQuantity
              className="mt-0.5"
              lastPriceChange={
                ticker?.lastPriceChange ?? crypto.stats?.priceChange24h ?? 0
              }
              maxDecimals={5}
            />
          </div>
        </div>
      </Button>
    </Link>
  );
}
