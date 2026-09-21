import { Loader } from 'lucide-react';
import { cn } from 'tailwind-variants';

import { useUiTranslation } from '~/lib/i18n';

interface Props {
  className?: string;
}

export default function PaywallConnecting({ className }: Props) {
  const ui = useUiTranslation();

  return (
    <div
      className={cn(
        'bg-input/80 flex h-60 items-center justify-center gap-2 p-4 text-foreground/80',
        className,
      )}
    >
      <Loader className="size-4.5 animate-spin" />
      <span className="text-[17px]">{ui('wallet.legacyConnectingWallet')}</span>
    </div>
  );
}
