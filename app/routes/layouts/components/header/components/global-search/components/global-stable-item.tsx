import { Language } from '~/common/config';
import { OrderBy } from '~/common/constants';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import ChangeQuantity from '~/components/ui/change-quantity';
import FiatValue from '~/components/ui/fiat-value';
import { Link } from '~/components/ui/link';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import useFeedParam from '~/hooks/use-feed-param';
import { useLanguage } from '~/hooks/use-language';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import { cn, formatQuery } from '~/lib/utils';
import type { ClientAsset, ClientAssetStat } from '~/routes/pages/markets/types/crypto';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';
import { useSideBarStore } from '~/stores/use-side-bar-store';

interface Props {
  asset: ClientAsset;
  assetStat: ClientAssetStat;
  ticker?: ClientTicker;
  onClick?: () => void;
  className?: string;
}

export default function GlobalStableItem({
  asset,
  assetStat,
  ticker,
  onClick,
  className,
}: Props) {
  const [language] = useLanguage();
  const name = language === Language.KO ? asset.nameKo || asset.name : asset.name;
  const feed = useFeedParam();
  const { handleTabChange } = useSideBarStore();
  const isMobileOrTablet = useMobileOrTabletQuery();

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
      onClick={() => {
        isMobileOrTablet && handleTabChange(null, true);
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
          {asset.avatarSvg ? (
            <SvgRenderer
              svg={asset.avatarSvg}
              className="size-8.5 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
            />
          ) : (
            <Avatar
              src={asset.avatar.small}
              fallback={asset.symbol.substring(0, 2)}
              className="size-8.5!"
            />
          )}
          <div className="shrink-1 truncate text-left">
            <h3
              className={cn('mb-[2px] truncate text-sm font-medium tracking-tight', {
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
            <p className="text-xs text-muted-foreground">{asset.symbol}</p>
          </div>
        </div>
        <div>
          <div className="flex flex-col items-end">
            <FiatValue
              className="block truncate text-sm leading-5 font-medium text-foreground"
              symbolClassName="text-xs"
              value={ticker?.lastPrice ?? assetStat.lastPrice}
              quote={ticker?.quote || 'USD'}
              priceScale={100}
            />
            <ChangeQuantity
              className="mt-[2px]"
              lastPriceChange={ticker?.lastPriceChange ?? assetStat.lastPriceChange}
              maxDecimals={5}
            />
          </div>
        </div>
      </Button>
    </Link>
  );
}
