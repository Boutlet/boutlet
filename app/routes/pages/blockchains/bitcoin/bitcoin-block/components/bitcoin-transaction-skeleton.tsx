import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function BitcoinTransactionSkeleton({ className }: Props) {
  return (
    <div className={cn('mb-6 grid h-64 grid-cols-1 rounded-xl border', className)}>
      <div className="px-5 py-4">
        <Skeleton className="h-7 w-3/4" />
      </div>
      <div className="grid grid-cols-1 gap-2 px-5 py-4">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-6 w-1/2" />
      </div>
    </div>
  );
}
