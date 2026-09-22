import { PinIcon } from '~/components/icons';
import { useUiTranslation } from '~/lib/i18n';
export function PostPinnedLabel({ className = '' }: { className?: string }) {
  const ui = useUiTranslation();
  return (
    <p
      className={`flex items-center gap-1.5 text-xs font-medium text-muted-foreground ${className}`}
    >
      <PinIcon className="size-3.5" />
      {ui('posts.pinnedPost_015b4')}
    </p>
  );
}
