import { DEFAULT_PROFILE_COLORS } from '~/common/config';
import DefaultProfileAvatarIcon from '~/components/svg/default-profile.svg?react';
import { cn } from '~/lib/utils';

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getProfileColorFromHandle(handle: string): string {
  const normalized = handle.trim().toLowerCase().replace(/^@/, '');
  const hash = hashString(normalized);

  return DEFAULT_PROFILE_COLORS[hash % DEFAULT_PROFILE_COLORS.length];
}

interface Props {
  handle?: string;
  className?: string;
}

export default function DefaultProfileAvatar({ handle, className }: Props) {
  const color = handle ? getProfileColorFromHandle(handle) : 'currentColor';

  return (
    <div className={cn('size-full bg-muted text-primary-foreground', className)}>
      <DefaultProfileAvatarIcon className="size-full" style={{ color }} />
      <span className="sr-only">{handle}</span>
    </div>
  );
}
