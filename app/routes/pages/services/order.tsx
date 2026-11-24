import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { BuyerTime } from '~/components/domain/paid-services/buyer-history';
import { DeliveryProgress } from '~/components/domain/paid-services/service-delivery-progress';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { TextArea } from '~/components/ui/primitives/text-area';
import { useServiceDeliveryEvents } from '~/hooks/use-service-delivery-events';
import { useServicePayment } from '~/hooks/use-web3/use-service-payment';
import { useServicePaymentToast } from '~/hooks/use-web3/use-service-payment-toast';
import { isWalletRequestCancelled } from '~/hooks/use-web3/utils/paywall-payment';
import {
  buyerCopy,
  canRequestRefund,
  orderLabel,
  orderPrice,
  runLabel,
} from '~/lib/paid-services/buyer';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText } from '~/lib/paid-services/delivery';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import {
  directFailed,
  getDirectStatus,
  hasSavedResult,
  waitingForRefund,
} from '~/lib/paid-services/direct';
import type { OrderDto } from '~/lib/paid-services/types';
import { WalletConnectionCancelled } from '~/lib/web3/external-wallet-controller';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'order');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
function ServiceOrderPageContent() {
  const data = useLoaderData<typeof loader>();
  const copy = serviceCopy(data.language);
  const buyer = buyerCopy(data.language);
  const [order, setOrder] = useState(data.payload as OrderDto);
  const [error, setError] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentCancelled, setPaymentCancelled] = useState(false);
  const [message, setMessage] = useState('');
  const payment = useServicePayment();
  const direct = order.purpose === 'DIRECT_RUN';
  const requestQuery = useQuery({
    queryKey: ['direct-service-status', data.viewerId, order.requestId],
    enabled: direct && !!order.requestId,
    queryFn: ({ signal }) => getDirectStatus(order.requestId!, signal),
    gcTime: 0,
    retry: false,
    refetchInterval: ({ state: { data } }) =>
      (directFailed(data?.status) && !waitingForRefund(data?.status)) ||
      hasSavedResult(data?.status)
        ? false
        : (data?.retryMs ?? 4000),
  });
  const directStatus = requestQuery.data?.status;
  const workspace = directStatus?.workspace ?? order.workspace;
  useServiceDeliveryEvents(
    direct &&
      order.requestId &&
      !hasSavedResult(directStatus) &&
      !(directFailed(directStatus) && !waitingForRefund(directStatus))
      ? 'x402/service-requests/' + order.requestId + '/events'
      : null,
    requestQuery.refetch,
  );
  const directResult = hasSavedResult(directStatus) ? directStatus.resultId : null;
  const runId = directStatus?.runId ?? order.runId;
  const confirmed = order.status === 'FUNDED' && (direct || !!order.entitlementId);
  const awaitingPass =
    order.status === 'PAYMENT_PENDING' || (order.status === 'FUNDED' && !confirmed);
  const startPaymentToast = useServicePaymentToast(
    confirmed
      ? 'succeeded'
      : awaitingPass || (paying && payment.status !== 'signing')
        ? 'confirming'
        : paying
          ? 'signing'
          : paymentCancelled
            ? 'cancelled'
            : 'failed',
  );
  const canRefund = canRequestRefund(order);
  const results = order.results ?? [];
  const serviceName =
    serviceText(order.serviceTitle ?? {}, data.language) || copy.service;
  useEffect(() => {
    if (paying || (!awaitingPass && order.status !== 'OPEN')) return;
    const controller = new AbortController();
    const timer = setInterval(() => {
      void serviceRequest<OrderDto>(`service-orders/${order.id}`, {
        signal: controller.signal,
      })
        .then((updated) => {
          if (!controller.signal.aborted) setOrder(updated);
        })
        .catch(() => {});
    }, 5000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [awaitingPass, order.id, order.status, paying]);
  async function pay() {
    if (direct || paying || !data.features.checkout || order.status !== 'OPEN') return;
    startPaymentToast('signing');
    setPaying(true);
    setPaymentCancelled(false);
    setError(false);
    try {
      const updated = await payment.pay(order);
      setOrder((current) => ({ ...current, ...updated }));
      await refresh();
    } catch (cause) {
      setPaymentCancelled(
        cause instanceof WalletConnectionCancelled || isWalletRequestCancelled(cause),
      );
      const updated = await refresh();
      if (!updated || updated.status === 'OPEN') setError(true);
    } finally {
      setPaying(false);
    }
  }

  async function refresh() {
    try {
      const updated = await serviceRequest<OrderDto>(`service-orders/${order.id}`);
      setOrder(updated);
      setError(false);
      return updated;
    } catch {
      setError(true);
    }
  }
  async function refund() {
    setBusy(true);
    setError(false);
    try {
      await serviceRequest(`service-orders/${order.id}/refund-requests`, {
        body: { reason, idempotencyKey: `refund_${order.id}` },
      });
      setMessage(copy.refundSent);
      await refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ServiceShell>
      <header>
        <p className="mb-2 text-sm text-muted-foreground">{copy.details}</p>
        <h1 className="text-2xl font-bold">
          {serviceName}
          {order.requestSymbol && ` · ${order.requestSymbol}`}
        </h1>
      </header>
      {error && <ServiceError message={copy.failed} />}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7">
        <p className="text-sm font-semibold text-brand-text">
          {directStatus?.paymentStatus === 'funded' && order.status === 'PAYMENT_PENDING'
            ? deliveryText(data.language)('paid')
            : orderLabel(order, data.language)}
        </p>
        <p className="mt-2 text-3xl font-bold tabular-nums">{orderPrice(order)}</p>
        <dl className="my-5 grid gap-3 border-y border-border-subtle py-5 text-sm [&_dd]:break-all [&_dt]:text-muted-foreground [&>div]:flex [&>div]:flex-wrap [&>div]:justify-between [&>div]:gap-x-4">
          <div>
            <dt>{buyer.orderNumber}</dt>
            <dd>{order.id}</dd>
          </div>
          <div>
            <dt>{buyer.orderedAt}</dt>
            <dd>
              <BuyerTime value={order.createdAt} language={data.language} precise />
            </dd>
          </div>
          <div>
            <dt>{buyer.network}</dt>
            <dd>{order.chainId === 91342 ? 'GIWA Sepolia' : `Chain ${order.chainId}`}</dd>
          </div>
          {order.escrow?.refundRequestUntil && (
            <div>
              <dt>{copy.refundUntil}</dt>
              <dd>
                <BuyerTime
                  value={order.escrow.refundRequestUntil}
                  language={data.language}
                  precise
                />
              </dd>
            </div>
          )}
        </dl>
        {order.status === 'OPEN' && (
          <p className="mb-3 text-sm text-muted-foreground">{copy.escrow}</p>
        )}
        {awaitingPass && directStatus?.paymentStatus !== 'funded' && (
          <p className="mb-3 text-sm text-muted-foreground">{copy.pending}</p>
        )}
        {direct && workspace && (
          <div className="mb-4 max-w-md">
            <DeliveryProgress
              workspace={workspace}
              language={data.language}
              mode="DIRECT"
              refundStatus={directStatus?.refundStatus}
            />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {!workspace &&
            results.map((result) => (
              <Button
                key={result.id}
                appearance="outline"
                nativeButton={false}
                render={<Link to={`/services/results/${result.id}`} />}
              >
                <FileText className="size-4" aria-hidden="true" />
                {results.length === 1
                  ? buyer.readResult
                  : result.title || buyer.readResult}
              </Button>
            ))}
          {!direct &&
            order.entitlementAvailable &&
            order.entitlementId &&
            order.status === 'FUNDED' && (
              <Button
                nativeButton={false}
                render={
                  <Link
                    to={`/services/${order.serviceId}?${new URLSearchParams({ versionId: order.serviceVersionId, entitlementId: order.entitlementId })}`}
                  />
                }
              >
                {copy.run}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            )}
          {!workspace &&
            directResult &&
            !results.some((result) => result.id === directResult) && (
              <Button
                appearance="outline"
                nativeButton={false}
                render={<Link to={`/services/results/${directResult}`} />}
              >
                {buyer.readResult}
              </Button>
            )}
          {!workspace && direct && runId && !directResult && !results.length && (
            <Button
              appearance="outline"
              nativeButton={false}
              render={<Link to={`/services/runs/${runId}`} />}
            >
              {directStatus?.runStatus
                ? runLabel(directStatus.runStatus.toUpperCase(), data.language) + ' · '
                : ''}
              {serviceDetailCopy(data.language).progress}
            </Button>
          )}
          {!direct && order.status === 'OPEN' && (
            <Button
              disabled={!data.features.checkout || paying}
              onClick={() => void pay()}
            >
              {paying
                ? payment.status === 'signing'
                  ? copy.sign
                  : copy.pending
                : copy.buy}
            </Button>
          )}
          <Button
            appearance="outline"
            disabled={paying}
            onClick={() => {
              void refresh();
              if (direct && order.requestId) void requestQuery.refetch();
            }}
          >
            {copy.retry}
          </Button>
        </div>
      </section>
      {canRefund && !message && (
        <details className="rounded-2xl border border-border-subtle bg-surface p-5">
          <summary className="cursor-pointer font-semibold">{copy.refund}</summary>
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              {copy.refundWindow(order.refundWindowSeconds / 86400)}
            </p>
            <TextArea
              aria-label={copy.refundReason}
              placeholder={copy.refundReason}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <Button
              disabled={busy || reason.trim().length < 3}
              appearance="outline"
              onClick={() => void refund()}
            >
              {copy.refund}
            </Button>
          </div>
        </details>
      )}
      {message && (
        <p role="status" className="rounded-xl bg-brand-soft p-4 text-sm text-brand-text">
          {message}
        </p>
      )}
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';

export default function ServiceOrderPage() {
  const data = useLoaderData<typeof loader>();
  return (
    <ServiceOrderPageContent key={`${data.viewerId}:${(data.payload as OrderDto).id}`} />
  );
}
