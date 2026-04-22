import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function FilterSkeleton({ className }: Props) {
  return (
    <div
      className={cn(
        'flex h-14 items-center gap-5 rounded-md border bg-background px-5',
        className,
      )}
    >
      {/* 썸네일 스켈레톤 */}
      <Skeleton className="h-8 w-8 rounded-full" />
      {/* 텍스트 스켈레톤 */}
      <div className="flex-1 space-y-0.5">
        <Skeleton className="h-4 w-1/2 rounded-md" />
        <Skeleton className="h-4 w-1/4 rounded-md" />
      </div>
    </div>
  );
}
