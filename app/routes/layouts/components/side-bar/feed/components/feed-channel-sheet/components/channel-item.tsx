import { CgProfile } from 'react-icons/cg';

import type { ChannelPreview } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, interpolate, toComma } from '~/lib/utils';

interface Props {
  channel: ChannelPreview;
  onClick: (channel: ChannelPreview) => void;
}

export default function ChannelItem({ channel, onClick }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();

  const name = channel.nameI18n?.[language] || channel.name;
  const description = channel.descriptionI18n?.[language] || channel.description;
  const avatarRenderCache = channel.currentAvatar?.renderCache;
  const isNews = channel.categories.includes('NEWS');

  return (
    <Button
      variant="outline"
      size="lg"
      className={cn(
        'flex h-26 w-full cursor-pointer items-center justify-start bg-background text-left transition-[background]',
      )}
      onClick={() => onClick(channel)}
    >
      <div className="flex w-full flex-col gap-3.5">
        <div className="flex gap-3">
          <Avatar
            src={
              avatarRenderCache?.derivatives?.sm?.url || avatarRenderCache?.original?.url
            }
            fallback={
              avatarRenderCache?.original?.blurhash ? (
                <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
              ) : (
                <CgProfile className="text-muted-foreground/90" />
              )
            }
            className="size-10 rounded-xl"
          />
          <div className="space-y-2.25">
            <p className="truncate overflow-hidden text-lg leading-none font-semibold whitespace-nowrap">
              {name}
            </p>
            <p className="text-xs leading-none text-muted-foreground/80">
              {isNews
                ? interpolate(t.sideBar.feed.tabSheet.newNews, {
                    count: toComma(channel.recentPostCount),
                  })
                : interpolate(t.sideBar.feed.tabSheet.newPosts, {
                    count: toComma(channel.recentPostCount),
                  })}
            </p>
          </div>
        </div>

        <p className="truncate text-sm leading-none text-muted-foreground/80">
          {description || t.sideBar.feed.tabSheet.noDescription}
        </p>
      </div>
    </Button>
  );
}
