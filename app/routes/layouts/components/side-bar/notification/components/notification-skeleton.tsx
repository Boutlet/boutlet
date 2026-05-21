import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

export default function NotificationSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('w-full px-3 py-1.5', className)}>
      <div className="flex h-16 items-center gap-2.75 rounded-lg border p-4">
        <Skeleton className="size-3.5 rounded-full" />
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-3.5 w-1/2" />
      </div>
    </div>
  );
}
