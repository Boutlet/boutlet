import { Skeleton } from '~/components/ui/skeleton';

interface Props {
  className?: string;
}

export default function BitcoinBlockInfoSkeleton({ className }: Props) {
  return (
    <div className={className}>
      <Skeleton className="h-8 w-56" />
      <div className="my-4 grid h-64 grid-cols-1 gap-1 rounded-xl border p-5 t:gap-4">
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="h-6 w-1/5" />
        <Skeleton className="h-6 w-2/5" />
      </div>
    </div>
  );
}
