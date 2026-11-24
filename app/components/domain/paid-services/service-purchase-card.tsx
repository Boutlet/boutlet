import { Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { formatUnits } from 'viem';

import { PaymentAsset } from '~/components/domain/post/paywall/paywall-purchase-card';
import { Button } from '~/components/ui/primitives/button';
import type { useDirectServiceRun } from '~/hooks/use-web3/use-direct-service-run';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText } from '~/lib/paid-services/delivery';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import type { DeliveryStats, ServicePlanDto } from '~/lib/paid-services/types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { DeliveryProgress, PaymentProgress } from './service-delivery-progress';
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
  onNewRun,
  stats,
  showPayment,
}: {
  language: string;
  plans: ServicePlanDto[];
  plan?: ServicePlanDto;
  onSelect: (id: string) => void;
  direct: ReturnType<typeof useDirectServiceRun>;
  disabled: boolean;
  signedIn: boolean;
  onNewRun: () => void;
  stats?: DeliveryStats;
  showPayment: boolean;
}) {
  const copy = serviceCopy(language);
  const text = serviceDetailCopy(language);
  const options = plans.map((p) => ({
    id: p.id,
    tokenSymbol: p.tokenSymbol,
    priceDisplay: formatUnits(BigInt(p.priceAtomic), p.tokenDecimals),
    network: p.networkName ?? `Chain ${p.chainId}`,
  }));
  const t = deliveryText(language);
  const status = direct.status;
  const orderId = status?.orderId ?? direct.pending?.orderId;
  const orderActions = orderId && (
    <div className="flex flex-wrap items-center gap-3 text-sm text-brand-text">
      {direct.checking && (
        <Button type="button" appearance="outline" onClick={() => void direct.refresh()}>
          {copy.retry}
        </Button>
      )}
      <Link to={`/services/orders/${orderId}`}>{copy.details}</Link>
    </div>
  );
  if (direct.locked && !showPayment) {
    return (
      <DeliveryProgress
        language={language}
        mode="DIRECT"
        workspace={status?.workspace}
        runStatus={status?.runStatus}
        runId={status?.runId}
        resultId={direct.saved ? status?.resultId : null}
        stats={stats}
        refundStatus={status?.refundStatus}
        onAgain={direct.finished ? onNewRun : undefined}
      >
        {orderActions}
      </DeliveryProgress>
    );
  }
  const paymentStep = direct.funded
    ? 4
    : direct.status?.paymentPhase === 'mined'
      ? 2
      : direct.status?.paymentPhase === 'submitted' ||
          direct.phase === 'delivering' ||
          direct.pending
        ? 1
        : 0;
  return (
    <div className="grid min-w-0 gap-3">
      {plan && !direct.locked && (
        <fieldset disabled={disabled || direct.locked}>
          <PaymentAsset
            options={options}
            option={options.find((p) => p.id === plan.id)}
            onChange={onSelect}
          />
        </fieldset>
      )}
      {direct.locked && showPayment && (
        <PaymentProgress
          language={language}
          stage={paymentStep}
          price={plan ? servicePrice(plan) : undefined}
          network={plan?.networkName ?? (plan && 'Chain ' + plan.chainId)}
          message={direct.funded ? t('paid') : direct.progress}
          failed={direct.failed}
        />
      )}
      {direct.error && <ServiceError message={direct.error} />}
      {!direct.locked && plan && (
        <Button
          type={signedIn ? 'submit' : 'button'}
          onClick={signedIn ? undefined : () => openLoginDialog()}
          size="lg"
          className="w-full"
          disabled={disabled || !direct.restored}
        >
          <Wallet aria-hidden="true" />
          {signedIn ? text.payAndRun(servicePrice(plan)) : text.login}
        </Button>
      )}
      {direct.pending && !direct.funded && orderActions}
      {direct.failed && !direct.funded && (
        <Button type="button" appearance="outline" onClick={onNewRun}>
          {text.again}
        </Button>
      )}
    </div>
  );
}
