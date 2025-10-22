import { Skeleton } from '~/components/ui/skeleton';

export default function ChainInfoSkeleton() {
  return (
    <div className="relative mb-6 h-[45.5px] w-full px-3">
      <div className="flex gap-3">
        {Array.from({ length: 10 }).map((_, index) => (
          <Skeleton key={index} className="mt-5.5 h-[100px] min-w-[85px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
