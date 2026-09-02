import { Loader } from 'lucide-react';
import { cn } from 'tailwind-variants';

import useRootLoaderData from '~/hooks/use-root-loader-data';

interface Props {
  className?: string;
}

export default function PaywallConnecting({ className }: Props) {
  const { t } = useRootLoaderData();

  return (
    <div
      className={cn(
        'flex h-60 items-center justify-center gap-2 bg-input/80 p-4 text-foreground/80',
        className,
      )}
    >
      <Loader className="size-4.5 animate-spin" />
      <span className="text-[17px]">{t.sideBar.feed.paywall.connectingWallet}</span>
    </div>
  );
}
