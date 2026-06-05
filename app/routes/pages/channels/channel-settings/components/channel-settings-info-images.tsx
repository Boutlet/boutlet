import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';

import useChannelSettingsLoaderData from '../../hooks/use-channel-settings-loader-data';

interface Props {
  className?: string;
}

export default function ChannelSettingsInfoImages({ className }: Props) {
  const { channel } = useChannelSettingsLoaderData();
  const [language] = useLanguage();

  const name = (channel.i18n as any)?.name?.[language] || channel.name;
  const avatarRenderCache = (channel.currentAvatar as any)?.renderCache;

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* 배너 */}
      <div className="absolute top-0 right-0 left-0 z-[-1]">
        <div className="h-21.75 w-full rounded-b-xl bg-accent/90 backdrop-blur-sm dark:bg-accent/50" />
      </div>

      {/* 채널 소개 */}
      <div className={cn('mt-17 flex items-start justify-between gap-2 px-4')}>
        {/* 아바타와 이름, 정보 */}
        <div className="flex w-full items-end gap-4">
          <Avatar
            src={
              avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url
            }
            fallback={
              avatarRenderCache?.original?.blurhash ? (
                <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
              ) : (
                name.substring(0, 2)
              )
            }
            className="size-18 rounded-2xl"
          />
          <div className="flex min-w-0 shrink gap-3">
            <Button variant="outline">로고 변경</Button>
            <Button variant="outline">배너 변경</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
