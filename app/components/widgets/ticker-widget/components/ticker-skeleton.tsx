import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function TickerSkeleton({ className }: Props) {
  return (
    <div className={cn('inline-flex h-16 w-full gap-1 rounded-xl border p-3', className)}>
      <div className="flex w-full justify-between">
        <div className="flex grow gap-2">
          <Skeleton className="mt-0.5 aspect-square size-8.5 rounded-full" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="mt-1 h-4 w-12.5 rounded-md" />
            <Skeleton className="h-2.5 w-7.5 rounded-md" />
          </div>
        </div>
        <div className="flex flex-col">
          <Skeleton className="mt-1 h-4 w-16.25 rounded-md" />
        </div>
      </div>
    </div>
  );
}
