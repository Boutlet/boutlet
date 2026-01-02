import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function FeedCommentSkeleton({ className }: Props) {
  return (
    <div className={cn('flex items-center gap-3 pb-0.5', className)}>
      <Skeleton className="mt-1 size-8 rounded-full" />
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-3 w-20 rounded-md" />
          <Skeleton className="h-3 w-12 rounded-md" />
        </div>
        <Skeleton className="h-4 w-64 rounded-md" />
      </div>
    </div>
  );
}
