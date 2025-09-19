import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function SearchingSkeleton({ className }: Props) {
  return (
    <div className={cn('my-4 flex flex-col gap-4', className)}>
      <Skeleton className="h-5 w-3/7 rounded-md" />
      <Skeleton className="h-5 w-5/7 rounded-md" />
      <Skeleton className="h-5 w-2/7 rounded-md" />
    </div>
  );
}
