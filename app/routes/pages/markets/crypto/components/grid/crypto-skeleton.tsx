import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function CryptoSkeleton({ className }: Props) {
  return (
    <div
      className={cn(
        'flex h-[120.83px] w-full flex-col justify-between rounded-xl p-4 shadow-sm shadow-border/70 @5xl:h-[124.83px] dark:border-1 dark:border-border/60 dark:shadow-none',
        className,
      )}
    >
      <div className="flex justify-between">
        <div className="flex grow-1 gap-2">
          <Skeleton className="mt-0.5 aspect-1/1 size-8.5 rounded-full" />
          <div className="flex w-1/2 flex-col justify-center">
            <Skeleton className="h-4 w-5/7 rounded-md" />
            <Skeleton className="mt-2 h-3 w-1/3 rounded-md" />
          </div>
        </div>
        <div className="flex w-1/3 flex-col items-end justify-center">
          <Skeleton className="h-5 w-5/6 rounded-md" />
          <Skeleton className="mt-1 h-2.5 w-3/5 rounded-md" />
          <Skeleton className="mt-1 h-2 w-1/4 rounded-md" />
        </div>
      </div>
      <div className="mb-1 flex justify-between">
        <Skeleton className="h-3 w-2/9 rounded-md" />
      </div>
    </div>
  );
}
