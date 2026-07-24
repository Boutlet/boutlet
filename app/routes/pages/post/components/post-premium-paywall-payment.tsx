import CryptoIcon from '~/components/ui/crypto-icon';
import NetworkIcon from '~/components/ui/network-icon';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { cn, toComma } from '~/lib/utils';

interface Props {
  option?: LockedPaywallOption;
  className?: string;
}

export default function PaywallPremiumPaywallPayment({ option, className }: Props) {
  const { t } = useRootLoaderData();

  if (!option) return null;
  return (
    <div
      className={cn(
        'flex h-60 flex-col items-center justify-center gap-6 bg-input/80 p-4 text-foreground/80 @xl:px-6 @xl:py-6',
        className,
      )}
    >
      <div className="flex flex-col items-center gap-1">
        <div className="flex shrink-0 items-baseline gap-1.5">
          <CryptoIcon
            symbol={option.tokenSymbol}
            className="relative top-px size-3.75 rounded-full"
          />
          <span className="font-medium">
            <span className="text-[22px]">{toComma(option.priceDisplay)}</span>
            <span className="ml-1 text-[21px]">{option.tokenSymbol}</span>
          </span>
        </div>
        <p className="text-base text-muted-foreground">
          {t.sideBar.feed.paywall.paymentProcessing}
        </p>
      </div>

      <div className="flex flex-col items-center gap-2.5">
        <p className="text-base text-foreground/80">
          {t.sideBar.feed.paywall.signPaymentDisclaimer}
        </p>
        <p className="flex items-baseline gap-1.5 text-sm text-foreground/60">
          <span>{t.sideBar.feed.paywall.paymentNetwork}</span>
          <div className="flex items-baseline gap-1">
            <NetworkIcon network={option.network} className="relative top-px size-3.5" />
            <span className="text-sm">{t.networks[option.network]}</span>
            <span className="text-sm">{t.networks.testnet}</span>
          </div>
        </p>
      </div>
    </div>
  );
}
