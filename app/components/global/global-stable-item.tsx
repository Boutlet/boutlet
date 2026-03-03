import { Language } from '~/common/config';
import { OrderBy } from '~/common/constants';
import type { ClientTicker } from '~/common/types/client-data.types';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import ChangeQuantity from '~/components/ui/change-quantity';
import FiatValue from '~/components/ui/fiat-value';
import Link from '~/components/ui/link';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { useLanguage } from '~/hooks/use-language';
import { cn, formatQuery } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

interface Props {
  orderBy: OrderBy;
  crypto: CryptoAsset;
  ticker?: ClientTicker;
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
      ? crypto.asset.name || 'Unknown'
      : language === 'ko'
        ? crypto.asset.nameKo || crypto.asset.name || 'Unknown'
        : crypto.asset.nameJa || crypto.asset.name || 'Unknown';

  return (
    <Link
      to={{
        pathname: '/markets/crypto',
        search:
          '?' +
          formatQuery({
            orderBy,
            symbol: crypto.asset.symbol,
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
          {crypto.asset.avatarSvg ? (
            <SvgRenderer
              svg={crypto.asset.avatarSvg}
              className="size-8.5 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
            />
          ) : (
            <Avatar
              src={crypto.asset.avatar.small}
              fallback={crypto.asset.symbol.substring(0, 2)}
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
            <p className="text-xs text-muted-foreground">{crypto.asset.symbol}</p>
          </div>
        </div>
        <div>
          <div className="flex flex-col items-end">
            <FiatValue
              className="block truncate text-sm leading-5 font-medium text-foreground"
              symbolClassName="text-xs"
              value={ticker?.lastPrice ?? crypto.lastPrice}
              quote={ticker?.quote || 'USD'}
              priceScale={crypto.priceScale || 100}
            />
            <ChangeQuantity
              className="mt-0.5"
              lastPriceChange={ticker?.lastPriceChange ?? crypto.lastPriceChange}
              maxDecimals={5}
            />
          </div>
        </div>
      </Button>
    </Link>
  );
}
