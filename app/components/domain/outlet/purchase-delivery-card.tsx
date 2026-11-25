import { ArrowRight } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import { BuyerTime } from '~/components/domain/paid-services/buyer-history';
import { Button } from '~/components/ui/primitives/button';
import { purchaseCopy, type PurchaseDelivery } from '~/lib/outlet/purchases';
import { deliveryText } from '~/lib/paid-services/delivery';

export function PurchaseDeliveryCard({
  delivery,
  language,
}: {
  delivery: PurchaseDelivery;
  language: string;
}) {
  const heading = useId();
  const copy = purchaseCopy(language);
  const text = copy.delivery;
  const t = deliveryText(language);
  const { status, workspaceId, resultId, finalizing } = delivery;
  const finished = status === 'PUBLISHED';
  const failed = status === 'FAILED' || status === 'EXPIRED';
  const ready = finished && !!resultId && !finalizing;
  const progressing =
    status === 'ACCEPTED' || status === 'STARTED' || status === 'WORKING';
  const presentation = {
    PAYMENT_PENDING: [copy.status.PAYMENT_PENDING, text.awaitingPayment],
    REQUESTED: [text.waiting, t('requestedDetail')],
    ACCEPTED: [t('working'), t('ACCEPTED')],
    STARTED: [t('working'), t('STARTED')],
    WORKING: [t('working'), t('WORKING')],
    PUBLISHED: [
      finalizing ? text.finalizing : t('published'),
      finalizing ? text.finalizingDetail : ready ? t('PUBLISHED') : t('noResult'),
    ],
    FAILED: [text.failed, t('FAILED')],
    EXPIRED: [text.expired, t('EXPIRED')],
    UNAVAILABLE: [text.unavailable, text.unavailableDetail],
  } satisfies Record<PurchaseDelivery['status'], readonly [string, string]>;
  const [label, description] = presentation[status] ?? presentation.UNAVAILABLE;
  const dates = finished
    ? [[text.publishedAt, delivery.publishedAt]]
    : [
        [t('deadline'), delivery.deadlineAt],
        [t('latestUpdate'), progressing ? delivery.progressUpdatedAt : null],
      ];
  const visibleDates = dates.filter((pair): pair is [string, string] => !!pair[1]);
  const href = workspaceId
    ? '/services/workspaces/' + encodeURIComponent(workspaceId)
    : ready && resultId
      ? '/services/results/' + encodeURIComponent(resultId)
      : null;
  const action = workspaceId ? text.openWorkspace : text.viewResult;
  return (
    <section
      aria-labelledby={heading}
      className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={heading} className="text-lg font-semibold">
          {text.title}
        </h2>
        <span
          role="status"
          className={cn(
            'rounded-full px-3 py-1 text-sm',
            ready || progressing
              ? 'bg-brand-soft text-brand-text'
              : failed
                ? 'bg-danger/10 text-danger'
                : 'bg-muted text-muted-foreground',
          )}
        >
          {label}
        </span>
      </div>
      {ready && delivery.resultTitle ? (
        <p className="font-semibold wrap-anywhere">{delivery.resultTitle}</p>
      ) : (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}
      {visibleDates.length > 0 && (
        <dl className="grid gap-2 text-sm">
          {visibleDates.map(([key, value]) => (
            <div
              key={key}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
            >
              <dt className="text-muted-foreground">{key}</dt>
              <dd className="tabular-nums">
                <BuyerTime value={value} language={language} precise />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {href && (
        <div className="flex sm:justify-end">
          <Button
            render={<Link to={href} />}
            nativeButton={false}
            appearance={ready ? 'solid' : 'outline'}
            tone={ready ? 'brand' : 'neutral'}
            size="sm"
            className="w-full gap-2 sm:w-auto"
          >
            {action}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </section>
  );
}
