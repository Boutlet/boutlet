import { Language } from '~/common/config';
import FiatValue from '~/components/ui/fiat-value';
import MarkDown from '~/components/ui/mark-down';
import QuoteValue from '~/components/ui/quote-value';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { toComma } from '~/lib/utils';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

import useCollectionsLoaderData from '../hooks/use-collections-loader-data';

interface Props {
  collection: Collection;
}

export default function CollectionInfo({ collection }: Props) {
  const { t } = useCollectionsLoaderData();
  const [language] = useLanguage();
  const [translatedDesc] = useCachedTranslate(
    collection.description ?? '',
    language !== Language.EN && language,
  );

  return (
    <div className="flex flex-col gap-8 @5xl:gap-10">
      {/* 스탯 */}
      <div className="flex justify-between gap-8 px-3 @5xl:px-8">
        <TooltipProvider delay={200}>
          {/* Floor Price */}
          <div className="flex flex-col items-end space-y-1">
            <Tooltip>
              <TooltipTrigger
                render={(props) => (
                  <p
                    className="text-xs font-normal tracking-tight text-secondary-foreground/80 @5xl:text-sm"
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
                className="block truncate text-xs leading-6 font-normal text-foreground @5xl:text-base"
                symbolClassName="text-xs @5xl:text-sm"
                value={collection.stats[0]?.floorPrice ?? 0}
                quote={collection.stats[0]?.quote}
              />
              <QuoteValue
                className="block truncate text-xs font-normal text-secondary-foreground @5xl:text-sm"
                symbolClassName="text-xs"
                value={collection.stats[0]?.floorPrice ?? 0}
                quote={collection.stats[0]?.quote}
              />
            </div>
          </div>

          {/* Sales 30d */}
          <div className="flex flex-col items-end space-y-1">
            <Tooltip>
              <TooltipTrigger
                render={(props) => (
                  <p
                    className="text-xs font-normal tracking-tight text-secondary-foreground/80 @5xl:text-sm"
                    {...props}
                  >
                    {t.details.collectionSales}
                  </p>
                )}
              />
              <TooltipContent>{t.details.collectionSalesTooltip}</TooltipContent>
            </Tooltip>
            <p className="block truncate text-xs leading-6 font-normal text-foreground @5xl:text-base">
              {toComma(collection.stats[0]?.sales30d ?? 0)}
            </p>
          </div>

          {/* Volume 30d */}
          <div className="flex flex-col items-end space-y-1">
            <Tooltip>
              <TooltipTrigger
                render={(props) => (
                  <p
                    className="text-xs font-normal tracking-tight text-secondary-foreground/80 @5xl:text-sm"
                    {...props}
                  >
                    {t.details.volume}
                  </p>
                )}
              />
              <TooltipContent>{t.details.volumeTooltip}</TooltipContent>
            </Tooltip>
            <div className="inline-block text-right">
              <FiatValue
                className="block truncate text-xs leading-6 font-normal text-foreground @5xl:text-base"
                symbolClassName="text-xs @5xl:text-sm"
                value={collection.stats[0]?.volume30d ?? 0}
                quote={collection.stats[0]?.quote}
              />
              <QuoteValue
                className="block truncate text-xs font-normal text-secondary-foreground @5xl:text-sm"
                symbolClassName="text-xs"
                value={collection.stats[0]?.volume30d ?? 0}
                quote={collection.stats[0]?.quote}
                maxDecimals={4}
              />
            </div>
          </div>
        </TooltipProvider>
      </div>

      {/* 설명 */}
      <div>
        <MarkDown content={translatedDesc} />
      </div>
    </div>
  );
}
