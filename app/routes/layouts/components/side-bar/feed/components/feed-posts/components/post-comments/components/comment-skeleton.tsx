import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function CommentSkeleton({ className }: Props) {
  return (
    <div className={cn('flex gap-3 pb-0.5', className)}>
      <Skeleton className="size-8 rounded-xl dark:bg-accent/40" />
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-3 w-20 rounded-md dark:bg-accent/40" />
          <Skeleton className="h-3 w-12 rounded-md dark:bg-accent/40" />
        </div>
        <Skeleton className="h-4 w-64 rounded-md dark:bg-accent/40" />
      </div>
    </div>
  );
}
