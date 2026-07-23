import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

export default function FeedPostSkeleton({ className }: { className?: string }) {
  return (
    <article
      className={cn(
        'flex h-fit w-full cursor-pointer flex-col items-start rounded-none bg-background shadow-xs t:rounded-xl dark:bg-accent/20 dark:shadow-none',
        'gap-2.5 px-4 py-4 @md:px-5 @md:pt-5 @md:pb-4 @lg:gap-3 @lg:px-5.5 @lg:pt-5.5 @lg:pb-4.5 @3xl:gap-4',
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
      <div className="mt-1 flex w-full flex-col gap-2 pb-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="mb-3 h-4 w-1/2" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    </article>
  );
}
