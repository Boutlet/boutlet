import { PaywallPurchaseCard } from '~/components/domain/post/paywall/paywall-purchase-card';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';

/** Keep older call sites on the same safe artwork as the current reader card. */
export default function PaywallPreview({
  lockedPaywall,
  onPayClick,
  className,
}: {
  lockedPaywall: LockedPaywall;
  onPayClick: () => void;
  className?: string;
}) {
  return (
    <PaywallPurchaseCard
      title={lockedPaywall.title}
      description={lockedPaywall.description}
      structurePreview={lockedPaywall.preview}
      options={lockedPaywall.options}
      stage="preview"
      onOptionChange={() => {}}
      onPurchase={onPayClick}
      onPay={onPayClick}
      onBack={() => {}}
      className={className}
    />
  );
}
