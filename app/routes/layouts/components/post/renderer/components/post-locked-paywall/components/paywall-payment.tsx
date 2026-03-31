import { Loader } from 'lucide-react';

import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { cn } from '~/lib/utils';

interface Props {
  option?: LockedPaywallOption;
  className?: string;
}

export default function PaywallPayment({ option, className }: Props) {
  const { t: _t } = useRootLoaderData();

  if (!option) return null;
  return (
    <div
      className={cn(
        'flex h-55 items-center justify-center gap-2 bg-input/80 p-4 text-foreground/80',
        className,
      )}
    >
      <Loader className="size-4.5 animate-spin" />
      <span className="text-[17px]">지갑에서 결제 서명을 진행하세요</span>
    </div>
  );
}
