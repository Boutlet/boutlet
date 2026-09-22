import { cn } from 'tailwind-variants';

import AssetIcon from '~/components/icons/asset-icon';
import NetworkIcon from '~/components/icons/network-icon';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { useUiTranslation } from '~/lib/i18n';
import { toComma } from '~/lib/utils';

interface Props {
  option?: LockedPaywallOption;
  className?: string;
}

export default function PaywallPayment({ option, className }: Props) {
  const ui = useUiTranslation();

  if (!option) return null;
  return (
    <div
      className={cn(
        'bg-input/80 flex h-60 flex-col items-center justify-center gap-6 p-4 text-foreground/80 @xl:px-6 @xl:py-6',
        className,
      )}
    >
      <div className="flex flex-col items-center gap-1">
        <div className="flex shrink-0 items-baseline gap-1.5">
          <AssetIcon
            symbol={option.tokenSymbol}
            className="relative top-px size-3.75 rounded-full"
          />
          <span className="font-medium">
            <span className="text-[18px]">{toComma(option.priceDisplay)}</span>
            <span className="ml-0.5 text-[17px]">{option.tokenSymbol}</span>
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {ui('wallet.legacyPaymentProcessing')}
        </p>
      </div>

      <div className="flex flex-col items-center gap-2.5">
        <p className="text-sm text-foreground/80">
          {ui('wallet.legacySignPaymentDisclaimer')}
        </p>
        <p className="flex items-baseline gap-1 text-xs text-foreground/60">
          <span>{ui('wallet.legacyPaymentNetwork')}</span>
          <div className="flex items-baseline gap-0.75">
            <NetworkIcon network={option.network} className="relative top-px size-3" />
            <span className="text-xs">{ui('wallet.network_' + option.network)}</span>
          </div>
        </p>
      </div>
    </div>
  );
}
