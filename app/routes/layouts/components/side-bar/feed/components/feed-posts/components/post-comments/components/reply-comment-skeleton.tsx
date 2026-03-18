import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function ReplyCommentSkeleton({ className }: Props) {
  return (
    <div className={cn('flex gap-2.5 pb-0.5', className)}>
      <Skeleton className="size-7 rounded-lg dark:bg-accent/30" />
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-3 w-14 rounded-md dark:bg-accent/30" />
          <Skeleton className="h-3 w-8 rounded-md dark:bg-accent/30" />
        </div>
        <Skeleton className="h-4 w-40 rounded-md dark:bg-accent/30" />
      </div>
    </div>
  );
}
