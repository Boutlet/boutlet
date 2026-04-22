import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function GridSkeleton({ className }: Props) {
  return (
    <div
      className={cn(
        'h-full w-full rounded-xl p-4 shadow-sm shadow-border/70 dark:border dark:border-border/60 dark:shadow-none',
        className,
      )}
    >
      <div>
        <Skeleton className="aspect-square w-full rounded-xl" />
      </div>
      <Skeleton className="mt-2 h-6 w-3/4 rounded-md" />
      <Skeleton className="mt-1 h-4 w-2/5 rounded-md" />
    </div>
  );
}
