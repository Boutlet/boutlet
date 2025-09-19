import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function ChatListSkeleton({ className }: Props) {
  return (
    <div className={cn('flex h-14 items-center gap-5 rounded-md border px-5', className)}>
      <div className="flex-1 space-y-0.5">
        <Skeleton className="mt-1 mb-2 h-4 w-1/2 rounded-md" />
        <Skeleton className="h-3 w-1/5 rounded-md" />
      </div>
    </div>
  );
}
