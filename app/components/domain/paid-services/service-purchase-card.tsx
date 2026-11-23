import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Info, Ticket, Wallet } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatUnits } from 'viem';

import {
  animatePurchasePanel,
  PaymentAsset,
  PaywallPrice,
} from '~/components/domain/post/paywall/paywall-purchase-card';
import {
  formatPaywallAmount,
  paywallReaderCopy,
} from '~/components/domain/post/paywall/paywall-reader-copy';
import { Button, ButtonSpinner } from '~/components/ui/primitives/button';
import {
  Popover,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { useServicePayment } from '~/hooks/use-web3/use-service-payment';
import { useServicePaymentToast } from '~/hooks/use-web3/use-service-payment-toast';
import { isWalletRequestCancelled } from '~/hooks/use-web3/utils/paywall-payment';
import { orderLabel } from '~/lib/paid-services/buyer';
import { ServiceApiError, serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { purchaseCopy } from '~/lib/paid-services/purchase-copy';
import type { OrderDto, ServiceDto, ServicePlanDto } from '~/lib/paid-services/types';
import { WalletConnectionCancelled } from '~/lib/web3/external-wallet-controller';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { ServiceError } from './service-ui';

type PurchaseProps = {
  service: ServiceDto;
  language: string;
  viewerId: string | null;
  checkoutEnabled: boolean;
  requestedPlan?: string;
  onFunded: (entitlementId: string) => void;
  onUsePass: (entitlementId: string) => void;
};
type PurchaseIntent = { planId: string; key: string; orderId?: string };

// A wallet handoff or reload must recover the same order, including a lost create response.
function readIntent(storageKey: string): PurchaseIntent | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    const id = /^[A-Za-z0-9_-]{1,80}$/;
    return value &&
      typeof value.key === 'string' &&
      id.test(value.key) &&
      typeof value.planId === 'string' &&
      id.test(value.planId) &&
      (value.orderId === undefined ||
        (typeof value.orderId === 'string' && id.test(value.orderId)))
      ? value
      : null;
  } catch {
    return null;
  }
}
function storeIntent(storageKey: string, intent: PurchaseIntent | null) {
  try {
    if (intent) sessionStorage.setItem(storageKey, JSON.stringify(intent));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Keep the active purchase in memory when browser storage is unavailable.
  }
}

function isTransientOrderError(error: Error) {
  return (
    !(error instanceof ServiceApiError) ||
    error.status >= 500 ||
    error.status === 408 ||
    error.status === 429
  );
}

function matchesSelection(order: OrderDto, service: ServiceDto, plan?: ServicePlanDto) {
  return (
    !!plan &&
    order.serviceId === service.id &&
    order.serviceVersionId === service.versionId &&
    order.planId === plan.id &&
    order.chainId === plan.chainId &&
    order.tokenAddress.toLowerCase() === plan.tokenAddress.toLowerCase() &&
    order.priceAtomic === plan.priceAtomic &&
    (order.tokenDecimals == null || order.tokenDecimals === plan.tokenDecimals)
  );
}

function PurchaseCard({
  service,
  language,
  viewerId,
  checkoutEnabled,
  requestedPlan,
  onFunded,
  onUsePass,
}: PurchaseProps) {
  const text = purchaseCopy(language);
  const copy = serviceCopy(language);
  const checkout = paywallReaderCopy(language);
  const plans = service.plans.filter((plan) => plan.enabled);
  const storageKey = `service-purchase:${viewerId}:${service.id}:${service.versionId}`;
  const [selectedPlan, selectPlan] = useState(requestedPlan);
  const [intent, setIntent] = useState<PurchaseIntent | null>(null);
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState<'create' | 'pay' | null>(null);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [requestedStep, setStep] = useState<1 | 2 | 3>(1);
  const [cancelled, setCancelled] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(requestedStep);
  const focusOnTransition = useRef(false);
  const lock = useRef(false);
  const current = useRef(true);
  const delivered = useRef<string | null>(null);
  const payment = useServicePayment();
  const client = useQueryClient();
  const plan =
    service.plans.find((p) => p.id === intent?.planId) ??
    plans.find((p) => p.id === selectedPlan) ??
    plans[0];
  const payable =
    !!viewerId &&
    restored &&
    checkoutEnabled &&
    !!plan?.enabled &&
    service.currentVersionId === service.versionId;
  useEffect(() => {
    current.current = true;
    const saved = viewerId ? readIntent(storageKey) : null;
    setIntent(saved);
    if (saved) setStep(3);
    setRestored(true);
    return () => {
      current.current = false;
    };
  }, [storageKey, viewerId]);

  const orderId = intent?.orderId;
  const orderKey = (id?: string) =>
    ['service-purchase', viewerId, service.id, service.versionId, id] as const;
  const orderOptions = (id?: string) => ({
    queryKey: orderKey(id),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      serviceRequest<OrderDto>(`service-orders/${id}`, { signal }),
  });
  const orderQuery = useQuery({
    ...orderOptions(orderId),
    enabled: !!viewerId && !!orderId && !busy,
    staleTime: 5000,
    gcTime: 0,
    retry: false,
    refetchInterval: ({ state: { data, error } }) => {
      if (error) return isTransientOrderError(error) ? 5000 : false;
      return data?.status === 'PAYMENT_PENDING' ||
        data?.status === 'OPEN' ||
        (data?.status === 'FUNDED' && !data.entitlementId)
        ? 5000
        : false;
    },
  });
  const order = orderQuery.data;
  const matchesOrder = order && matchesSelection(order, service, plan);
  const confirmed = matchesOrder && order.status === 'FUNDED' && order.entitlementId;
  const unknownOrder =
    orderQuery.error instanceof ServiceApiError && orderQuery.error.status === 404;
  const step =
    requestedStep === 2 &&
    (unknownOrder || (order && (!matchesOrder || order.status !== 'OPEN')))
      ? 3
      : requestedStep;
  useLayoutEffect(() => {
    const previous = previousStep.current;
    previousStep.current = step;
    if (step === previous) return;
    const animation = animatePurchasePanel(panel.current, step < previous);
    if (focusOnTransition.current) heading.current?.focus({ preventScroll: true });
    focusOnTransition.current = false;
    return () => animation?.cancel();
  }, [step]);
  useEffect(() => {
    if (confirmed && delivered.current !== confirmed) {
      delivered.current = confirmed;
      storeIntent(storageKey, null);
      onFunded(confirmed);
    }
  }, [confirmed, onFunded, storageKey]);

  function save(next: PurchaseIntent | null) {
    storeIntent(storageKey, next);
    setIntent(next);
  }
  function go(next: 1 | 2 | 3, focus = true) {
    focusOnTransition.current = focus;
    setStep(next);
  }
  function reset(focus = true) {
    save(null);
    setError('');
    setExpired(false);
    setCancelled(false);
    go(1, focus);
  }

  async function pay() {
    if (
      !payable ||
      !plan ||
      lock.current ||
      expired ||
      (orderId &&
        (!order || !matchesOrder || order.status !== 'OPEN' || orderQuery.isError))
    )
      return;
    lock.current = true;
    startPaymentToast(orderId ? 'signing' : 'preparing');
    go(3);
    setError('');
    setCancelled(false);
    const attempt =
      intent?.planId === plan.id ? intent : { key: crypto.randomUUID(), planId: plan.id };
    let paymentOrder = order;
    try {
      if (!orderId) {
        setBusy('create');
        save(attempt);
        paymentOrder = await serviceRequest<OrderDto>('service-orders', {
          body: {
            serviceId: service.id,
            serviceVersionId: service.versionId,
            planId: plan.id,
            idempotencyKey: attempt.key,
          },
        });
        if (!current.current) return;
        client.setQueryData(orderKey(paymentOrder.id), paymentOrder);
        save({ ...attempt, orderId: paymentOrder.id });
      }
      // An idempotent create can return an already funded or processing order.
      if (
        !paymentOrder ||
        !matchesSelection(paymentOrder, service, plan) ||
        paymentOrder.status !== 'OPEN'
      )
        return;
      setBusy('pay');
      await client.cancelQueries({ queryKey: orderKey(paymentOrder.id) });
      if (!current.current) return;
      const updated = await payment.pay(paymentOrder);
      client.setQueryData(orderKey(paymentOrder.id), updated);
    } catch (cause) {
      if (!current.current) return;
      const expired =
        cause instanceof ServiceApiError &&
        cause.code === 'PAYMENT_AUTHORIZATION_EXPIRED';
      const cancelled =
        cause instanceof WalletConnectionCancelled || isWalletRequestCancelled(cause);
      setExpired(expired);
      setCancelled(cancelled);
      setError(expired ? text.expired : cancelled ? text.canceled : copy.failed);
      // A rejected wallet request has not submitted a signature.
      if (cancelled) {
        go(2);
        return;
      }
      // Reconcile a possibly lost signed response before offering another signature.
      if (paymentOrder) {
        await client
          .fetchQuery({ ...orderOptions(paymentOrder.id), staleTime: 0, retry: false })
          .catch(() => undefined);
      }
    } finally {
      lock.current = false;
      if (current.current) setBusy(null);
    }
  }

  const terminal =
    order &&
    (!matchesOrder || !['OPEN', 'FUNDED', 'PAYMENT_PENDING'].includes(order.status));
  const waiting =
    (!orderQuery.error || isTransientOrderError(orderQuery.error)) &&
    matchesOrder &&
    (order.status === 'PAYMENT_PENDING' ||
      (order.status === 'FUNDED' && !order.entitlementId));
  const orderUnavailable = orderQuery.isError || (order && !matchesOrder);
  const progressError = orderUnavailable
    ? copy.failed
    : !expired && !terminal
      ? error
      : '';
  const settling = waiting || (busy === 'pay' && payment.status === 'pending');
  const loadingOrder = !!orderId && !order && !orderQuery.isError;
  const canRetry =
    !busy &&
    !expired &&
    !orderQuery.isError &&
    (!orderId || (matchesOrder && order.status === 'OPEN'));
  const canReturnToConfirmation = step === 3 && canRetry && !orderId;
  const usablePass = order?.entitlementAvailable !== false ? confirmed : null;
  const canBuyAgain = !busy && (confirmed || expired || unknownOrder || terminal);
  const startPaymentToast = useServicePaymentToast(
    confirmed
      ? 'succeeded'
      : busy === 'create'
        ? 'preparing'
        : settling || loadingOrder || (busy && error)
          ? 'confirming'
          : busy === 'pay'
            ? 'signing'
            : cancelled
              ? 'cancelled'
              : 'failed',
  );
  const options = plans.map((p) => ({
    id: p.id,
    tokenSymbol: p.tokenSymbol,
    priceDisplay: formatUnits(BigInt(p.priceAtomic), p.tokenDecimals),
    network: p.networkName ?? `Chain ${p.chainId}`,
  }));
  const option = options.find((p) => p.id === plan?.id);
  function progressTitle() {
    if (confirmed) return text.ready;
    if (expired) return text.expired;
    if (settling) return checkout.settle;
    if (progressError) return null;
    if (loadingOrder) return checkout.settle;
    if (busy === 'create') return text.preparing;
    if (busy === 'pay') return copy.sign;
    return order ? orderLabel(order, language) : null;
  }
  const refundWindow =
    (matchesOrder && order.refundWindowSeconds) || plan?.refundWindowSeconds;
  const statusText = progressTitle();
  const statusHint = settling
    ? copy.pending
    : busy === 'pay'
      ? checkout.signingHint
      : null;
  const progressIndex = confirmed ? 2 : settling ? 1 : 0;
  const purchaseDisabled =
    !checkoutEnabled || !plan?.enabled || service.versionId !== service.currentVersionId;
  return (
    <div className="min-w-0 space-y-3">
      <section
        id="service-purchase"
        className="h-96 min-w-0 scroll-mt-20 overflow-hidden rounded-2xl border border-border bg-surface text-foreground"
        aria-label={text.title}
      >
        <div
          ref={panel}
          key={step}
          data-step={step}
          className="flex h-full min-w-0 flex-col gap-4 p-5 sm:p-6"
        >
          <div className="flex shrink-0 items-center gap-2">
            {(step === 2 || canReturnToConfirmation) && (
              <Button
                iconOnly
                appearance="ghost"
                tone="neutral"
                size="sm"
                className="-ml-2"
                aria-label={checkout.back}
                onClick={() => {
                  setError('');
                  go(step === 2 ? 1 : 2);
                }}
              >
                <ArrowLeft aria-hidden="true" />
              </Button>
            )}
            {step === 1 && (
              <Ticket className="size-5 shrink-0 text-brand-text" aria-hidden="true" />
            )}
            <h2
              ref={heading}
              tabIndex={-1}
              className="mr-auto min-w-0 text-base font-semibold wrap-anywhere outline-none"
            >
              {step === 1 ? text.title : step === 2 ? text.confirm : checkout.progress}
            </h2>
            {step > 1 && (
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {step} / 3
              </span>
            )}
            <Popover>
              <PopoverTrigger
                iconOnly
                appearance="ghost"
                tone="neutral"
                size="sm"
                className="-mr-2 shrink-0 text-muted-foreground"
                aria-label={text.help}
                title={text.help}
              >
                <Info className="size-4" aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                side="bottom"
                positionerProps={{ collisionPadding: 12 }}
                className="w-72 max-w-[calc(100vw-1.5rem)] gap-3 p-4"
              >
                <PopoverTitle className="pr-7">{text.help}</PopoverTitle>
                <PopoverCloseButton label={checkout.close} />
                <PopoverDescription>{text.helpDescription}</PopoverDescription>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {checkout.walletHint}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {checkout.networkHint}
                </p>
              </PopoverContent>
            </Popover>
          </div>
          <div className="-m-1 flex min-h-0 min-w-0 flex-1 [scrollbar-width:thin] flex-col gap-3 overflow-y-auto overscroll-contain p-1">
            {step === 1 && option && (
              <div className="my-auto space-y-1">
                <p className="flex flex-wrap items-baseline gap-2">
                  <strong className="text-4xl font-bold tracking-tight tabular-nums">
                    {formatPaywallAmount(option.priceDisplay)}
                  </strong>
                  <span className="font-semibold">{option.tokenSymbol}</span>
                </p>
                <p className="text-sm wrap-anywhere text-muted-foreground">
                  {option.network} · {copy.perRun}
                </p>
              </div>
            )}
            {step === 2 && (
              <div className="space-y-3">
                <PaymentAsset
                  options={options}
                  option={option}
                  onChange={(id) => {
                    if (intent?.planId !== id) save(null);
                    selectPlan(id);
                    setError('');
                  }}
                />
                {error && <ServiceError message={error} />}
                {!error && orderQuery.isError && <ServiceError message={copy.failed} />}
              </div>
            )}
            {step === 3 && (
              <>
                <div
                  className="my-auto flex flex-col items-center gap-2 text-center"
                  role="status"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-text">
                    {confirmed ? (
                      <Check className="size-5" aria-hidden="true" />
                    ) : busy || waiting || loadingOrder ? (
                      <ButtonSpinner className="size-5 animate-spin motion-reduce:animate-none" />
                    ) : (
                      <Wallet className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <PaywallPrice option={option} />
                  {statusText && <p className="font-semibold break-keep">{statusText}</p>}
                  {statusHint && (
                    <p className="text-xs text-muted-foreground">{statusHint}</p>
                  )}
                  {option && (
                    <p className="text-xs wrap-anywhere text-muted-foreground">
                      {option.network}
                    </p>
                  )}
                  {!terminal && !expired && (
                    <ol
                      className="mt-1 flex flex-wrap justify-center gap-x-2 gap-y-1 text-xs"
                      aria-label={checkout.progress}
                    >
                      {[checkout.approvalStep, checkout.confirmStep, text.receive].map(
                        (label, index) => (
                          <li
                            key={label}
                            aria-current={index === progressIndex ? 'step' : undefined}
                            className="inline-flex items-center gap-2 text-muted-foreground aria-[current=step]:font-semibold aria-[current=step]:text-brand-text"
                          >
                            {index > 0 && (
                              <ArrowRight
                                className="size-3 text-muted-foreground"
                                aria-hidden="true"
                              />
                            )}
                            {label}
                          </li>
                        ),
                      )}
                    </ol>
                  )}
                </div>
                {!confirmed && !waiting && progressError && (
                  <ServiceError message={progressError} />
                )}
              </>
            )}
          </div>
          {step === 1 && (
            <div className="shrink-0 space-y-2 border-t border-border-subtle pt-4">
              {purchaseDisabled && (
                <p className="text-sm text-muted-foreground">
                  {checkoutEnabled ? text.unavailable : copy.disabled}
                </p>
              )}
              <Button
                size="lg"
                className="w-full"
                disabled={purchaseDisabled || (!!viewerId && !restored)}
                onClick={() => (viewerId ? go(2) : openLoginDialog())}
              >
                {viewerId ? text.buy : text.login}
              </Button>
            </div>
          )}
          {step === 2 && (
            <div className="shrink-0 space-y-3 border-t border-border-subtle pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {checkout.total}
                </span>
                <PaywallPrice option={option} />
              </div>
              <Button
                size="lg"
                className="h-auto min-h-11 w-full whitespace-normal"
                disabled={!payable || !canRetry}
                onClick={() => void pay()}
              >
                <Wallet aria-hidden="true" />
                {option
                  ? checkout.pay
                      .replace('{amount}', formatPaywallAmount(option.priceDisplay))
                      .replace('{symbol}', option.tokenSymbol)
                  : checkout.unavailable}
              </Button>
            </div>
          )}
          {step === 3 && (usablePass || canRetry || canBuyAgain) && (
            <div className="shrink-0 space-y-2">
              {usablePass && (
                <Button
                  className="w-full"
                  onClick={() => {
                    onUsePass(usablePass);
                    reset(false);
                  }}
                >
                  {text.use}
                </Button>
              )}
              {canRetry && (
                <Button className="w-full" disabled={!payable} onClick={() => void pay()}>
                  {text.retry}
                </Button>
              )}
              {canBuyAgain && (
                <Button className="w-full" appearance="ghost" onClick={() => reset()}>
                  {text.again}
                </Button>
              )}
            </div>
          )}
        </div>
      </section>
      <aside className="space-y-1 px-1 text-xs leading-relaxed text-muted-foreground">
        <h3 className="font-medium text-foreground">{text.terms}</h3>
        <p>
          {copy.escrow} {!!refundWindow && copy.refundWindow(refundWindow / 86400)}
        </p>
      </aside>
    </div>
  );
}
export function ServicePurchaseCard(props: PurchaseProps) {
  return (
    <PurchaseCard
      key={JSON.stringify([props.viewerId, props.service.id, props.service.versionId])}
      {...props}
    />
  );
}
