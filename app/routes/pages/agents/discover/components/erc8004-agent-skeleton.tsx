import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function Erc8004AgentSkeleton({ className }: Props) {
  return (
    <div
      className={cn(
        'flex h-42 w-full flex-col justify-between rounded-xl p-4 shadow-sm shadow-border/70 dark:border dark:border-border/60 dark:shadow-none',
        className,
      )}
    >
      <div className="flex justify-between">
        <div className="flex grow gap-2">
          <Skeleton className="aspect-square size-8 rounded-lg" />
          <div className="flex w-1/2 flex-col justify-center">
            <Skeleton className="h-4 w-5/7 rounded-md" />
          </div>
        </div>
        <div className="flex w-1/3 flex-col items-end justify-center">
          <Skeleton className="h-5 w-2/3 rounded-md" />
          <Skeleton className="mt-1 h-2.5 w-2/5 rounded-md" />
        </div>
      </div>
      <div className="mb-1 flex justify-between">
        <Skeleton className="h-3.5 w-2/9 rounded-md" />
      </div>
    </div>
  );
}
