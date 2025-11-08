import { Skeleton } from '~/components/ui/skeleton';

export default function BlocksSkeleton() {
  return (
    <div className="relative h-[144px] w-full overflow-hidden px-1 py-2 select-none">
      <div className="flex gap-3">
        {Array.from({ length: 30 }).map((_, index) => (
          <Skeleton key={index} className="mt-5.5 h-[100px] min-w-[85px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
