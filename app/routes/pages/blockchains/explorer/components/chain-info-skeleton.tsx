import { Skeleton } from '~/components/ui/skeleton';

export default function ChainInfoSkeleton({ className }: { className?: string }) {
  return (
    <div className={`relative mb-6 h-[45.5px] w-full px-3 ${className}`}>
      <div className="flex justify-between gap-4">
        <div className="flex flex-col items-end space-y-0.5">
          <Skeleton className="mt-0.5 h-3.5 w-18" />
          <Skeleton className="mt-2 h-4 w-22" />
        </div>
      </div>
    </div>
  );
}
