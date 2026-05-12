import type { Network } from '~/common/network';
import FiatValue from '~/components/elements/markets/fiat-value';
import QuoteValue from '~/components/elements/markets/quote-value';
import { LinkIconCollectible } from '~/components/ui/link-icon';
import { Separator } from '~/components/ui/separator';
import { Skeleton } from '~/components/ui/skeleton';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { toComma } from '~/lib/utils';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

import useCollectiblesLoaderData from '../../../hooks/use-collectibles-loader-data';

interface Props {
  isLoading: boolean;
  collectible?: Collectible;
  collection?: Collection;
  lastSalePrice: {
    price: number | null;
    quote: string | null;
  };
}

export default function CollectibleDetailsPrice({
  isLoading,
  collectible,
  collection,
  lastSalePrice,
}: Props) {
  const { t } = useCollectiblesLoaderData();

  return (
    <div className="rounded-xl border p-4 t:p-6">
      <div className="space-y-1">
        <Tooltip>
          <TooltipTrigger delay={200}>
            <p className="pl-2 text-sm font-light text-secondary-foreground t:text-base">
              {t.words.bestPrice}
            </p>
          </TooltipTrigger>
          <TooltipContent>{t.details.bestListPrice}</TooltipContent>
        </Tooltip>
        {collectible?.markets[0]?.bestListPrice ? (
          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger delay={200}>
                <LinkIconCollectible
                  linkName={collectible.markets[0]?.dataSource}
                  network={collectible?.network as Network}
                  contract={collectible?.contract?.address}
                  itemId={collectible?.itemId}
                  size="icon-4xl"
                />
              </TooltipTrigger>
              <TooltipContent>
                {t.links[collectible.markets[0]?.dataSource]}
              </TooltipContent>
            </Tooltip>

            <div className="inline-block text-right">
              <FiatValue
                className="block truncate text-2xl leading-6 font-normal text-foreground"
                symbolClassName="text-lg"
                value={collectible.markets[0]?.bestListPrice}
                quote={collectible.markets[0]?.bestListQuote}
              />
              <QuoteValue
                className="block truncate text-sm font-normal text-secondary-foreground"
                symbolClassName="text-xs"
                value={collectible.markets[0]?.bestListPrice}
                quote={collectible.markets[0]?.bestListQuote}
              />
            </div>
          </div>
        ) : (
          <p className="truncate pl-2 text-2xl font-light text-muted-foreground/60">
            {t.words.notForSale}
          </p>
        )}
      </div>
      <Separator className="my-6" />
      <div className="flex justify-between px-2">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex h-full flex-col items-end space-y-1">
              <Skeleton className="h-5 w-20 rounded-md" />
              <div className="flex flex-col items-end gap-1">
                {i !== 1 && <Skeleton className="h-5 w-23 rounded-md" />}
                <Skeleton className="h-5 w-13 rounded-md" />
              </div>
            </div>
          ))
        ) : (
          <TooltipProvider delay={200}>
            {/* Floor Price */}
            <div className="flex flex-col items-end space-y-1">
              <Tooltip>
                <TooltipTrigger
                  render={(props) => (
                    <p
                      className="text-xs font-light tracking-tight text-secondary-foreground t:text-sm"
                      {...props}
                    >
                      {t.details.collectionFloorPrice}
                    </p>
                  )}
                />
                <TooltipContent>{t.details.collectionFloorPriceTooltip}</TooltipContent>
              </Tooltip>
              <div className="inline-block text-right">
                <FiatValue
                  className="block truncate text-xs leading-6 font-normal text-foreground t:text-base"
                  symbolClassName="text-xs t:text-sm"
                  value={collection?.stats[0]?.floorPrice ?? 0}
                  quote={collection?.stats[0]?.quote}
                />
                <QuoteValue
                  className="block truncate text-xs font-normal text-secondary-foreground t:text-sm"
                  symbolClassName="text-xs"
                  value={collection?.stats[0]?.floorPrice ?? 0}
                  quote={collection?.stats[0]?.quote}
                />
              </div>
            </div>

            {/* Sales 30d */}
            <div className="flex flex-col items-end space-y-1">
              <Tooltip>
                <TooltipTrigger
                  render={(props) => (
                    <p
                      className="text-xs font-light tracking-tight text-secondary-foreground t:text-sm"
                      {...props}
                    >
                      {t.details.collectionSales}
                    </p>
                  )}
                />
                <TooltipContent>{t.details.collectionSalesTooltip}</TooltipContent>
              </Tooltip>
              <p className="block truncate text-xs leading-6 font-normal text-foreground t:text-base">
                {toComma(collection?.stats[0]?.sales30d ?? 0)}
              </p>
            </div>

            {/* Last Sale Price */}
            <div className="flex flex-col items-end space-y-1">
              <Tooltip>
                <TooltipTrigger
                  render={(props) => (
                    <p
                      className="text-xs font-light tracking-tight text-secondary-foreground t:text-sm"
                      {...props}
                    >
                      {t.details.lastSalePrice}
                    </p>
                  )}
                />
                <TooltipContent>{t.details.lastSalePriceTooltip}</TooltipContent>
              </Tooltip>
              {lastSalePrice.price && lastSalePrice.quote && (
                <div className="inline-block text-right">
                  <FiatValue
                    className="block truncate text-xs leading-6 font-normal text-foreground t:text-base"
                    symbolClassName="text-xs t:text-sm"
                    value={lastSalePrice.price}
                    quote={lastSalePrice.quote}
                  />
                  <QuoteValue
                    className="block truncate text-xs font-normal text-secondary-foreground t:text-sm"
                    symbolClassName="text-xs"
                    value={lastSalePrice.price}
                    quote={lastSalePrice.quote}
                  />
                </div>
              )}
            </div>
          </TooltipProvider>
        )}
      </div>
    </div>
  );
}
