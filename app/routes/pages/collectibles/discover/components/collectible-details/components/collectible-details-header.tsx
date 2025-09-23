import { Avatar } from '~/components/ui/avatar';
import { Link } from '~/components/ui/link';
import { LinkIconProject } from '~/components/ui/link-icon';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import useFeedParam from '~/hooks/use-feed-param';
import { useMobileQuery } from '~/hooks/use-media-query';
import { bts, formatQuery } from '~/lib/utils';
import type { ClientCollectible } from '~/routes/pages/collectibles/types/discover';

import useDiscoverLoaderData from '../../../hooks/use-discover-loader-data';

interface Props {
  collectible?: ClientCollectible & {
    collection?: {
      _id?: any;
      avatar?: string;
      name?: string;
      links?: { name: string; link: string }[];
    };
  };
}

export default function CollectibleDetailsHeader({ collectible }: Props) {
  const { t } = useDiscoverLoaderData();
  const isMobile = useMobileQuery();
  const feed = useFeedParam();

  return (
    <div className="space-y-4">
      <div className="flex w-full flex-wrap items-center justify-between">
        <Link
          className="shrink-1"
          to={{
            pathname: '/collectibles/collections',
            search:
              '?' +
              formatQuery({
                collection: bts(collectible?.collection?._id),
                ...(feed && { feed }),
              }),
          }}
        >
          <div className="flex items-center gap-[5px] t:gap-2">
            <Avatar
              src={collectible?.collection.avatar}
              fallback={collectible?.collection.name.substring(0, 2).toUpperCase()}
              size={isMobile ? '2xs' : 'xs'}
            />
            <h2 className="truncate text-sm font-medium tracking-[-0.25px] t:text-xl t:tracking-[-0.15px]">
              {collectible?.collection.name}
            </h2>
          </div>
        </Link>
        <div className="ml-auto shrink-0">
          <TooltipProvider delay={100}>
            {collectible?.collection?.links?.map((link) => (
              <Tooltip key={link.name}>
                <TooltipTrigger>
                  <LinkIconProject
                    linkName={link.name}
                    size={isMobile ? 'icon' : 'icon-lg'}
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
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.25px] t:text-4xl t:tracking-[-0.15px]">
          {collectible?.name}
        </h1>
      </div>
    </div>
  );
}
