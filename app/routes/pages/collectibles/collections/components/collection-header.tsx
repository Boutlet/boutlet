import LazyImage from '~/components/ui/lazy-image';
import { LinkIconProject } from '~/components/ui/link-icon';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

import useCollectionsLoaderData from '../hooks/use-collections-loader-data';

interface Props {
  collection: Collection;
}

export default function CollectionHeader({ collection }: Props) {
  const { t } = useCollectionsLoaderData();
  const isMobileOrTablet = useMobileOrTabletQuery();

  return (
    <div className="flex w-full flex-col justify-between gap-2 @7xl:flex-row @7xl:items-center">
      <div className="flex gap-2 @4xl:gap-4">
        <div className="aspect-square size-8 shrink-0 overflow-hidden rounded-full @4xl:size-12">
          <LazyImage src={collection.avatar} />
        </div>
        <h2 className="text-2xl font-bold tracking-tight @4xl:mt-1 @4xl:text-4xl">
          {collection.name}
        </h2>
      </div>
      <div className="shrink-0 self-end @7xl:self-auto">
        <TooltipProvider delay={100}>
          {collection.links?.map((link) => (
            <Tooltip key={link.name}>
              <TooltipTrigger>
                <LinkIconProject
                  linkName={link.name}
                  size={isMobileOrTablet ? 'icon' : 'icon-lg'}
                  href={link.link}
                  className="text-muted-foreground"
                />
              </TooltipTrigger>
              <TooltipContent>{t.links[link.name]}</TooltipContent>
            </Tooltip>
          ))}
        </TooltipProvider>
      </div>
    </div>
  );
}
