import { CgProfile } from 'react-icons/cg';

import type { ChannelPreview } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { cn, toComma } from '~/lib/utils';
// import useDiscoverLoaderData from '~/routes/pages/collectibles/discover/hooks/use-discover-loader-data';

interface Props {
  channel: ChannelPreview;
  onClick: () => void;
}

export default function ChannelItem({ channel, onClick }: Props) {
  // const { t } = useDiscoverLoaderData();

  const avatarRenderCache = channel.currentAvatar?.renderCache;

  return (
    <Button
      variant="outline"
      size="lg"
      className={cn(
        'flex h-26 w-full cursor-pointer items-center justify-start bg-background text-left transition-[background]',
      )}
      onClick={onClick}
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
              {channel.name}
            </p>
            <p className="text-xs leading-none text-muted-foreground/80">
              새 포스트 {toComma(channel.recentPostCount)}개
            </p>
          </div>
        </div>

        <p className="truncate text-sm leading-none text-muted-foreground/80">
          {channel.description ||
            '설명 없음 설명 없음 설명 없음 설명 없음 설명 없음 설명 없음 설명 없음 설명 없음 설명 없음 설명 없음 설명 없음 설명 없음'}
        </p>
      </div>
    </Button>
  );
}
