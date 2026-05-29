import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

export default function FeedPostSkeleton({ className }: { className?: string }) {
  return (
    <article
      className={cn(
        'flex h-full w-full flex-col items-start rounded-xl bg-background shadow-xs dark:shadow-none',
        'gap-3.5 px-3.5 py-4 @sm:gap-4 @sm:px-4.5 @sm:py-5 @lg:gap-4.5 @2xl:px-5 @2xl:py-6 @3xl:gap-5 @3xl:px-7 @3xl:py-8',
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <Skeleton
          className={cn(
            'flex shrink-0 items-center justify-center overflow-hidden rounded-xl',
            'size-10 t:size-9',
          )}
        />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <div className="mt-1 flex w-full flex-col gap-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="mb-2 h-4 w-2/3" />
      </div>
    </article>
  );
}
