import { Skeleton } from '~/components/ui/skeleton';

interface Props {
  className?: string;
}

export default function BitcoinTxTransfersSkeleton({ className }: Props) {
  return (
    <div className={className}>
      <Skeleton className="h-7 w-48" />
      <div className="my-4 flex h-[207px] flex-col gap-1 rounded-xl border p-5 t:gap-4">
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="h-6 w-1/5" />
      </div>
    </div>
  );
}
