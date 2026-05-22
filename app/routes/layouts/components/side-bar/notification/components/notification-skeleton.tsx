import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

export default function NotificationSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'px-3 py-4.5 @md:px-4 @md:py-5 @lg:px-4.5 @lg:py-5.25 @xl:px-5.25 @xl:py-6 @2xl:px-6.5 @2xl:py-7.5',
        className,
      )}
    >
      <div className="flex items-start gap-3 @md:gap-3.5 @lg:gap-4">
        <Skeleton className="size-9 rounded-lg" />
        <div className="flex flex-1 flex-col gap-2.5">
          <Skeleton className="h-3.5 w-1/2" />
          <Skeleton className="h-3.5 w-1/3" />
        </div>
      </div>
    </div>
  );
}
