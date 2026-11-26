import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { Link } from 'react-router';

import { BuyerTime } from '~/components/domain/paid-services/buyer-history';
import { ServiceError, ServiceShell } from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { paywallNetworkLabel } from '~/components/domain/post/paywall/paywall-reader-copy';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import { TextArea } from '~/components/ui/primitives/text-area';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  canRequestPurchaseRefund,
  purchaseAmount,
  purchaseCopy,
  type PurchaseDto,
  purchaseNetwork,
  purchasePollInterval,
  refundButtonLabel,
} from '~/lib/outlet/purchases';
import { ServiceApiError, serviceRequest } from '~/lib/paid-services/client';
import { paidServicePath } from '~/lib/paid-services/paths';
import { getPaywallPostPath } from '~/lib/posts/paywall-anchor';

import { PurchaseDeliveryCard } from './purchase-delivery-card';
import { PurchaseKindBadge } from './purchase-history';
import { PurchaseCopyValue, PurchaseTransaction } from './purchase-transaction';

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere tabular-nums">{children}</dd>
    </div>
  );
}
export function PurchaseReceipt({
  purchase,
  language,
  onRefund,
  unavailable = false,
}: {
  purchase: PurchaseDto;
  language: string;
  onRefund: () => void;
  unavailable?: boolean;
}) {
  const copy = purchaseCopy(language),
    ui = useUiTranslation(),
    eligibility = purchase.refundEligibility;
  const product = purchase.product;
  const productHref =
    product &&
    ('serviceId' in product
      ? paidServicePath(product)
      : getPaywallPostPath({ ...product, language }));
  const deadline = eligibility?.deadline ?? purchase.escrow?.refundRequestUntil;
  const elapsed = deadline && Date.parse(deadline) < Date.now();
  const reason = unavailable
    ? 'STATE_CHECK_REQUIRED'
    : elapsed && eligibility?.allowed
      ? 'WINDOW_CLOSED'
      : (eligibility?.reason ?? 'STATE_CHECK_REQUIRED');
  const refundedReason =
    purchase.refundReasonCode === 'QUALITY_COMPLAINT'
      ? purchase.refundReason
      : copy.refundCauses[purchase.refundReasonCode ?? ''];
  const canRefund = canRequestPurchaseRefund(purchase) && !unavailable;
  const actionLabel = canRefund
    ? copy.refund
    : refundButtonLabel(
        { ...purchase, refundEligibility: { allowed: false, reason, deadline } },
        language,
      );
  let funds = copy.held;
  if (BigInt(purchase.escrow?.releasedAtomic ?? '0') > 0n) funds = copy.settled;
  else if (BigInt(purchase.escrow?.refundedAtomic ?? '0') > 0n)
    funds = copy.status[purchase.status];
  else if (reason === 'REVIEW_PENDING') funds = copy.status.REFUND_REVIEW;
  else if (reason === 'REFUND_PENDING') funds = copy.status.REFUND_PENDING;
  else if (['STATE_CHECK_REQUIRED', 'SETTLEMENT_PENDING'].includes(reason))
    funds = copy.checking;
  else if (reason === 'NOT_FUNDED') funds = copy.status[purchase.status];
  else if (reason === 'FUNDS_UNAVAILABLE' || !purchase.escrow) funds = copy.checking;
  return (
    <article className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7">
      <div className="grid justify-items-start gap-2.5">
        <PurchaseKindBadge kind={purchase.kind} language={language} />
        <h2 className="text-xl font-semibold wrap-anywhere">
          {serviceText(purchase.title ?? {}, language) || copy.unavailableTitle}
        </h2>
        {purchase.sellerName && (
          <p className="text-sm text-muted-foreground">
            {copy.seller} · {purchase.sellerName}
          </p>
        )}
        {productHref && (
          <Link
            to={productHref}
            className="inline-flex items-center gap-1 text-sm font-medium text-brand-text underline-offset-4 hover:underline"
          >
            {purchase.kind === 'services' ? copy.openService : copy.openSection}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-y border-border-subtle py-5">
        <div>
          <p className="text-sm text-muted-foreground">{copy.amount}</p>
          <p className="mt-1 text-3xl font-semibold wrap-anywhere tabular-nums">
            {purchaseAmount(purchase)}{' '}
            <span className="text-xl">{purchase.tokenSymbol}</span>
          </p>
        </div>
        <span className="rounded-full bg-brand-soft px-3 py-1 text-sm text-brand-text">
          {copy.status[purchase.status]}
        </span>
      </div>
      <dl className="grid gap-4 py-5 text-sm">
        <DetailRow label={copy.number}>{purchase.id}</DetailRow>
        <DetailRow
          label={
            purchase.status === 'PAYMENT_PENDING' || purchase.status === 'FAILED'
              ? copy.requestedAt
              : copy.paidAt
          }
        >
          <BuyerTime value={purchase.paidAt} language={language} precise />
        </DetailRow>
        <DetailRow label={copy.network}>
          {paywallNetworkLabel(purchaseNetwork(purchase), ui)}
        </DetailRow>
        <DetailRow label={copy.wallet}>
          <PurchaseCopyValue
            value={purchase.payerAddress}
            copyLabel={copy.copyWallet}
            copiedLabel={copy.copied}
          />
        </DetailRow>
        <DetailRow label={copy.transaction}>
          <PurchaseTransaction purchase={purchase} language={language} />
        </DetailRow>
      </dl>
      {purchase.kind === 'services' && (
        <>
          <dl className="grid gap-4 border-t border-border-subtle py-5 text-sm">
            <DetailRow label={copy.escrow}>{funds}</DetailRow>
            {deadline && (
              <DetailRow label={copy.refundDeadline}>
                <BuyerTime value={deadline} language={language} precise />
              </DetailRow>
            )}
            {BigInt(purchase.escrow?.refundedAtomic ?? '0') > 0n && (
              <DetailRow label={copy.refundedAmount}>
                {purchaseAmount({
                  ...purchase,
                  priceAtomic: purchase.escrow!.refundedAtomic,
                })}{' '}
                {purchase.tokenSymbol}
              </DetailRow>
            )}
            {purchase.refundedAt && (
              <DetailRow label={copy.refundedAt}>
                <BuyerTime value={purchase.refundedAt} language={language} precise />
              </DetailRow>
            )}
            {purchase.refundTxHash && (
              <DetailRow label={copy.refundTransaction}>
                <PurchaseTransaction
                  purchase={{ ...purchase, txHash: purchase.refundTxHash }}
                  language={language}
                />
              </DetailRow>
            )}
            {refundedReason && (
              <DetailRow label={copy.refundedReason}>{refundedReason}</DetailRow>
            )}
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
            <p className="text-xs text-muted-foreground">{copy.refundReason[reason]}</p>
            <Button
              appearance="outline"
              tone="neutral"
              className="w-full sm:w-auto"
              disabled={!canRefund}
              onClick={onRefund}
            >
              {actionLabel}
            </Button>
          </div>
        </>
      )}
    </article>
  );
}

export function PurchaseRequestDetails({
  fields,
  language,
}: {
  fields: PurchaseDto['requestFields'];
  language: string;
}) {
  const copy = purchaseCopy(language);
  const locale = uiLanguage(language);
  return (
    <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7">
      <h2 className="text-lg font-semibold">{copy.requestDetails}</h2>
      {fields?.length ? (
        <dl className="divide-y divide-border-subtle text-sm">
          {fields.map(({ key, label, labelTranslations, value }) => (
            <div
              key={key}
              className="grid min-w-0 gap-1.5 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4"
            >
              <dt className="wrap-anywhere text-muted-foreground">
                {labelTranslations?.[locale] || label}
              </dt>
              <dd className="wrap-anywhere whitespace-pre-wrap sm:text-right">
                {value === '' ? (
                  <span className="text-muted-foreground">{copy.emptyValue}</span>
                ) : (
                  String(value)
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">
          {fields ? copy.requestEmpty : copy.requestUnavailable}
        </p>
      )}
    </section>
  );
}

export function PurchaseDetail({
  initial,
  language,
  viewerId,
}: {
  initial: PurchaseDto;
  language: string;
  viewerId: string;
}) {
  const copy = purchaseCopy(language);
  const queryClient = useQueryClient();
  const key = ['outlet-purchase', viewerId, language, initial.kind, initial.id];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      serviceRequest<PurchaseDto>(`outlet/purchases/${initial.kind}/${initial.id}`, {
        signal,
        locale: language,
        query:
          initial.kind === 'services'
            ? new URLSearchParams({ includeRequest: 'false' })
            : undefined,
      }),
    initialData: initial,
    gcTime: 0,
    retry: false,
    refetchInterval: ({ state: { data } }) => (data ? purchasePollInterval(data) : 5000),
  });
  const purchase = query.data;
  const [open, setOpen] = useState(false),
    [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [error, setError] = useState('');
  const attempt = useRef<{ reason: string; key: string } | null>(null);
  const submitting = useRef(false);
  const policy = serviceText(purchase.refundPolicy ?? {}, language);
  async function submit() {
    const text = reason.trim();
    if (
      submitting.current ||
      text.length < 3 ||
      text.length > 1000 ||
      !canRequestPurchaseRefund(purchase) ||
      query.isError
    )
      return;
    submitting.current = true;
    setBusy(true);
    setError('');
    if (!attempt.current || attempt.current.reason !== text)
      attempt.current = { reason: text, key: `refund_${crypto.randomUUID()}` };
    try {
      const response = await serviceRequest<{ status: string }>(
        `service-orders/${purchase.id}/refund-requests`,
        {
          body: { reason: text, idempotencyKey: attempt.current.key },
        },
      );
      // A successful receipt means accepted for review, never refunded on-chain.
      if (response.status === 'OPEN' || response.status === 'REVIEWING')
        queryClient.setQueryData<PurchaseDto>(key, {
          ...purchase,
          status: 'REFUND_REVIEW',
          refundEligibility: {
            allowed: false,
            reason: 'REVIEW_PENDING',
            deadline: purchase.refundEligibility?.deadline ?? null,
          },
        });
      attempt.current = null;
      setSent(true);
      setOpen(false);
      void query.refetch();
    } catch (cause) {
      setError(
        cause instanceof ServiceApiError && cause.status === 409
          ? copy.eligibilityChanged
          : copy.failed,
      );
      void query.refetch();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <ServiceShell>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{copy.details}</h1>
          {(query.isError || purchasePollInterval(purchase)) && (
            <Button
              appearance="outline"
              tone="neutral"
              size="sm"
              className="shrink-0"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              {copy.refresh}
            </Button>
          )}
        </div>
        <PurchaseReceipt
          purchase={purchase}
          language={language}
          unavailable={query.isError}
          onRefund={() => {
            setError('');
            setOpen(true);
          }}
        />
        {sent && (
          <p
            role="status"
            className="rounded-xl bg-brand-soft p-4 text-sm text-brand-text"
          >
            {copy.refundSent}
          </p>
        )}
        {query.isError && <ServiceError message={copy.refreshFailed} />}
        {purchase.kind === 'services' && (
          <>
            {purchase.delivery && (
              <PurchaseDeliveryCard delivery={purchase.delivery} language={language} />
            )}
            <PurchaseRequestDetails fields={initial.requestFields} language={language} />
          </>
        )}
      </div>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!busy) setOpen(next);
        }}
      >
        <DialogContent size="md" closeButtonProps={{ disabled: busy }}>
          <DialogHeader>
            <DialogTitle>{copy.refund}</DialogTitle>
            <DialogDescription>
              {serviceText(purchase.title ?? {}, language) || copy.unavailableTitle}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {copy.amount} · {purchaseAmount(purchase)} {purchase.tokenSymbol}
            </p>
            {policy && (
              <div className="space-y-2 rounded-xl bg-neutral-soft p-4">
                <p className="text-sm font-semibold">{copy.policy}</p>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                  {policy}
                </p>
              </div>
            )}
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label htmlFor="purchase-refund-reason" className="text-sm font-medium">
                  {copy.reason} *
                </label>
                <span className="text-xs text-muted-foreground">
                  {reason.length.toLocaleString(language)}/1,000
                </span>
              </div>
              <TextArea
                id="purchase-refund-reason"
                value={reason}
                maxLength={1000}
                disabled={busy}
                className="min-h-32"
                aria-describedby="purchase-refund-help"
                placeholder={copy.reasonPlaceholder}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
            <p id="purchase-refund-help" className="text-sm text-muted-foreground">
              {copy.refundHelp}
            </p>
            {error && <ServiceError message={error} />}
            {(!canRequestPurchaseRefund(purchase) || query.isError) && (
              <p role="status" className="text-sm text-muted-foreground">
                {
                  copy.refundReason[
                    query.isError
                      ? 'STATE_CHECK_REQUIRED'
                      : purchase.refundEligibility?.allowed
                        ? 'WINDOW_CLOSED'
                        : (purchase.refundEligibility?.reason ?? 'STATE_CHECK_REQUIRED')
                  ]
                }
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button
              appearance="outline"
              tone="neutral"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              {copy.cancel}
            </Button>
            <Button
              disabled={
                busy ||
                reason.trim().length < 3 ||
                !canRequestPurchaseRefund(purchase) ||
                query.isError
              }
              onClick={() => void submit()}
            >
              {busy ? copy.sending : copy.submit}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ServiceShell>
  );
}
