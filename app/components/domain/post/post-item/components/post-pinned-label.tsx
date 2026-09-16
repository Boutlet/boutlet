import { PinIcon } from '~/components/icons';
export function PostPinnedLabel({ className = '' }: { className?: string }) {
  return (
    <p
      className={`flex items-center gap-1.5 text-xs font-medium text-muted-foreground ${className}`}
    >
      <PinIcon className="size-3.5" />
      고정된 포스트
    </p>
  );
}
