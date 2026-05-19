import { Skeleton } from '~/components/ui/skeleton';

export default function ChannelSkeleton() {
  return (
    <div className="flex h-31 w-full animate-pulse flex-col justify-center gap-4 rounded-lg bg-background px-5">
      <div className="flex w-full items-center">
        <Skeleton className="size-10 shrink-0 rounded-xl" />
        <div className="ml-4 flex w-full flex-col gap-2.5">
          <Skeleton className="h-4 w-1/3 rounded" />
          <Skeleton className="h-3 w-1/4 rounded" />
        </div>
      </div>
      <div className="h-[32px]">
        <Skeleton className="h-3 w-3/4 rounded" />
      </div>
    </div>
  );
}
