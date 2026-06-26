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
  handle: string;
  className?: string;
}

export default function DefaultProfileAvatar({ handle, className }: Props) {
  const color = getProfileColorFromHandle(handle);

  return (
    <div className={cn('size-full bg-muted', className)} style={{ color }}>
      <DefaultProfileAvatarIcon className="size-full" />
      <span className="sr-only">{handle}</span>
    </div>
  );
}
