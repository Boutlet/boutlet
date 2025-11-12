import { Skeleton } from '~/components/ui/skeleton';

interface Props {
  className?: string;
}

export default function EvmAddressInfoSkeleton({ className }: Props) {
  return (
    <div className={className}>
      <Skeleton className="h-7 w-56" />
      <div className="my-4 flex h-[240.5px] flex-col gap-1 rounded-xl border p-5 @4xl:h-[148.5px] @4xl:gap-4">
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="mt-3 h-6 w-1/5 @4xl:mt-0" />
      </div>
    </div>
  );
}
