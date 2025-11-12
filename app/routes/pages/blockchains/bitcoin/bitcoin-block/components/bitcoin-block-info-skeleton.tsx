import { Skeleton } from '~/components/ui/skeleton';

interface Props {
  className?: string;
}

export default function BitcoinBlockInfoSkeleton({ className }: Props) {
  return (
    <div className={className}>
      <Skeleton className="h-7 w-56" />
      <div className="my-4 flex h-[694px] flex-col gap-1 rounded-xl border p-5 @4xl:h-[386px] @4xl:gap-4">
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="mt-3 h-6 w-1/5 @4xl:mt-0" />
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="mt-3 h-6 w-3/5 @4xl:mt-0" />
        <Skeleton className="h-6 w-2/5" />
      </div>
    </div>
  );
}
