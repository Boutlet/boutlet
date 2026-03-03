import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function GlobalCryptoSkeleton({ className }: Props) {
  return (
    <div
      className={cn('inline-flex h-[64px] w-full gap-1 rounded-xl border p-3', className)}
    >
      <div className="flex w-full justify-between">
        <div className="flex grow-1 gap-2">
          <Skeleton className="mt-0.5 aspect-1/1 size-8.5 rounded-full" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="mt-1 h-4 w-[50px] rounded-md" />
            <Skeleton className="h-2.5 w-[30px] rounded-md" />
          </div>
        </div>
        <div className="flex flex-col">
          <Skeleton className="mt-1 h-4 w-[65px] rounded-md" />
        </div>
      </div>
    </div>
  );
}
