import type { ChannelPreview, UserPreview } from '~/common/types/data.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { cn } from '~/lib/utils';

interface NotificationUserAvatarProps {
  user: UserPreview;
  className?: string;
}

export function NotificationUserAvatar({ user, className }: NotificationUserAvatarProps) {
  return (
    <Avatar
      src={
        user.currentAvatar?.renderCache?.derivatives?.md?.url ||
        user.currentAvatar?.renderCache?.original?.url
      }
      fallback={
        user.currentAvatar?.renderCache?.original?.blurhash ? (
          <AvatarBlurhash hash={user.currentAvatar.renderCache.original.blurhash} />
        ) : (
          <DefaultProfileAvatar
            handle={user.handle}
            className="text-muted-foreground/90"
          />
        )
      }
      className={cn('size-9 rounded-xl', className)}
    />
  );
}

interface NotificationChannelAvatarProps {
  channel: ChannelPreview;
  onClick?: () => void;
  className?: string;
}

export function NotificationChannelAvatar({
  channel,
  onClick,
  className,
}: NotificationChannelAvatarProps) {
  return (
    <Avatar
      src={
        channel.currentAvatar?.renderCache?.derivatives?.md?.url ||
        channel.currentAvatar?.renderCache?.original?.url
      }
      fallback={
        channel.currentAvatar?.renderCache?.original?.blurhash ? (
          <AvatarBlurhash hash={channel.currentAvatar.renderCache.original.blurhash} />
        ) : (
          channel.name.substring(0, 2)
        )
      }
      onClick={onClick}
      className={cn(
        'size-9 rounded-lg',
        {
          'cursor-pointer': onClick,
        },
        className,
      )}
    />
  );
}
