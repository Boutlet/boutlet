import { ArrowRight, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { formatUnits } from 'viem';

import { PaymentAsset } from '~/components/domain/post/paywall/paywall-purchase-card';
import { Button } from '~/components/ui/primitives/button';
import type { useDirectServiceRun } from '~/hooks/use-web3/use-direct-service-run';
import { buyerCopy } from '~/lib/paid-services/buyer';
import { serviceCopy } from '~/lib/paid-services/copy';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import type { ServicePlanDto } from '~/lib/paid-services/types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { ServiceError } from './service-ui';
import { servicePrice } from './service-widget';

export function ServicePurchaseCard({
  language,
  plans,
  plan,
  onSelect,
  direct,
  disabled,
  signedIn,
}: {
  language: string;
  plans: ServicePlanDto[];
  plan?: ServicePlanDto;
  onSelect: (id: string) => void;
  direct: ReturnType<typeof useDirectServiceRun>;
  disabled: boolean;
  signedIn: boolean;
}) {
  const copy = serviceCopy(language);
  const text = serviceDetailCopy(language);
  const buyer = buyerCopy(language);
  const options = plans.map((p) => ({
    id: p.id,
    tokenSymbol: p.tokenSymbol,
    priceDisplay: formatUnits(BigInt(p.priceAtomic), p.tokenDecimals),
    network: p.networkName ?? `Chain ${p.chainId}`,
  }));
  return (
    <div className="grid min-w-0 gap-3">
      {plan && (
        <fieldset disabled={disabled || direct.locked}>
          <PaymentAsset
            options={options}
            option={options.find((p) => p.id === plan.id)}
            onChange={onSelect}
          />
        </fieldset>
      )}
      {direct.progress && (
        <p role="status" className="text-sm font-semibold text-brand-text">
          {direct.progress}
        </p>
      )}
      {direct.error && <ServiceError message={direct.error} />}
      {direct.saved ? (
        <Button
          nativeButton={false}
          render={<Link to={`/services/results/${direct.status.resultId}`} />}
          className="w-full"
          size="lg"
        >
          {buyer.readResult}
          <ArrowRight aria-hidden="true" />
        </Button>
      ) : (
        !direct.pending &&
        plan && (
          <Button
            type={signedIn ? 'submit' : 'button'}
            onClick={signedIn ? undefined : () => openLoginDialog()}
            data-source="DIRECT"
            size="lg"
            className="w-full"
            disabled={disabled || direct.locked || !direct.restored}
          >
            <Wallet aria-hidden="true" />
            {signedIn ? text.payAndRun(servicePrice(plan)) : text.login}
          </Button>
        )
      )}
      {direct.pending && !direct.saved && (
        <div className="flex flex-wrap gap-3 text-sm text-brand-text">
          {direct.checking && (
            <Button
              type="button"
              appearance="outline"
              onClick={() => void direct.refresh()}
            >
              {copy.retry}
            </Button>
          )}
          <Link to={`/services/orders/${direct.pending.orderId}`}>{copy.details}</Link>
          {direct.status?.runId && (
            <Link to={`/services/runs/${direct.status.runId}`}>{text.progress}</Link>
          )}
        </div>
      )}
      {(direct.saved || direct.failed) && (
        <Button type="button" appearance="outline" onClick={direct.newRun}>
          {text.again}
        </Button>
      )}
      {plan && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {copy.escrow} {copy.refundWindow(plan.refundWindowSeconds / 86400)}
        </p>
      )}
    </div>
  );
}
