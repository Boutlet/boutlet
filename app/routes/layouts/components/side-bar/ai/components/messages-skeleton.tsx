import { Skeleton } from '~/components/ui/skeleton';

export default function MessagesSkeleton() {
  return (
    <div className="flex flex-col">
      <Skeleton className="mt-6 h-11 w-1/3 self-end rounded-2xl" />
      <Skeleton className="mt-6 h-4 w-3/5 self-start rounded-md" />
      <Skeleton className="mt-1 h-4 w-5/5 self-start rounded-md" />
      <Skeleton className="mt-5 h-4 w-4/5 self-start rounded-md" />
      <Skeleton className="mt-1 h-4 w-5/5 self-start rounded-md" />
      <Skeleton className="mt-1 h-4 w-2/5 self-start rounded-md" />
      <Skeleton className="mt-6 h-4 w-3/5 self-start rounded-md" />
      <Skeleton className="mt-1 h-4 w-1/2 self-start rounded-md" />
    </div>
  );
}
