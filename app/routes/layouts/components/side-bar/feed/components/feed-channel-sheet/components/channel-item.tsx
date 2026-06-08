import type { ChannelData } from '~/common/types/data.types';
import EyeCheckIcon from '~/components/svg/eye-check.svg?react';
import EyeOffIcon from '~/components/svg/eye-off.svg?react';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, interpolate, toComma } from '~/lib/utils';

interface Props {
  channel: ChannelData;
  onClick: (channel: ChannelData) => void;
}

export default function ChannelItem({ channel, onClick }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();

  const name = channel.i18n?.name?.[language] || channel.name;
  const description = channel.i18n?.description?.[language] || channel.description;
  const avatarRenderCache = channel.currentAvatar?.renderCache;
  const isNews = channel.categories.includes('NEWS');

  const isPrivate = channel.visibility === 'PRIVATE';
  const member = channel.members?.[0] || null;

  return (
    <Button
      variant="outline"
      size="lg"
      className={cn(
        'flex h-26 w-full cursor-pointer items-center justify-start bg-background px-3 text-left transition-[background] t:px-4',
      )}
      onClick={() => onClick(channel)}
    >
      <div className="flex w-full flex-col gap-3.5">
        <div className="flex gap-3">
          <Avatar
            src={
              avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url
            }
            fallback={
              avatarRenderCache?.original?.blurhash ? (
                <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
              ) : (
                channel.name.substring(0, 2)
              )
            }
            className="size-10 rounded-xl"
          />
          <div className="space-y-2.25">
            <div className="flex items-center gap-1.5">
              <p className="truncate overflow-hidden text-lg leading-none font-semibold whitespace-nowrap">
                {name}
              </p>
              {isPrivate && member?.status !== 'ACTIVE' && (
                <EyeOffIcon className="size-3.5 text-muted-foreground" />
              )}
              {isPrivate && member?.status === 'ACTIVE' && (
                <EyeCheckIcon className="size-3.5 text-muted-foreground" />
              )}
            </div>

            <p className="text-xs leading-none text-muted-foreground/80">
              {isNews
                ? t.sideBar.feed.tabSheet.newsChannel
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
