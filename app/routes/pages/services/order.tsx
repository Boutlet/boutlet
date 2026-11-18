import { useEffect, useState } from 'react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';
import { formatUnits } from 'viem';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { Button } from '~/components/ui/primitives/button';
import { TextArea } from '~/components/ui/primitives/text-area';
import { useServicePayment } from '~/hooks/use-web3/use-service-payment';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { OrderDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'order');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
function ServiceOrderPageContent() {
  const data = useLoaderData<typeof loader>();
  const copy = serviceCopy(data.language);
  const [order, setOrder] = useState(data.payload as OrderDto);
  const [error, setError] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const payment = useServicePayment();
  const canRefund =
    order.status === 'FUNDED' &&
    (!order.escrow ||
      (BigInt(order.escrow.releasedAtomic) === 0n &&
        BigInt(order.escrow.refundedAtomic) === 0n &&
        (!order.escrow.refundRequestUntil ||
          Date.parse(order.escrow.refundRequestUntil) > Date.now())));
  useEffect(() => {
    if (order.entitlementId || !['PAYMENT_PENDING', 'OPEN'].includes(order.status))
      return;
    const controller = new AbortController();
    const timer = setInterval(() => {
      void serviceRequest<OrderDto>(`service-orders/${order.id}`, {
        signal: controller.signal,
      })
        .then(setOrder)
        .catch(() => {});
    }, 5000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [order.id, order.status, order.entitlementId]);
  async function pay() {
    setError(false);
    try {
      setOrder(await payment.pay(order));
    } catch {
      setError(true);
    }
  }

  async function refresh() {
    try {
      setOrder(await serviceRequest<OrderDto>(`service-orders/${order.id}`));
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
    <ServiceShell title={copy.checkout}>
      {error && <ServiceError message={copy.failed} />}
      <p className="text-2xl font-semibold">
        {formatUnits(BigInt(order.priceAtomic), 18)} BOUT
      </p>
      <p>
        {copy.status}: {order.status}
      </p>
      <p className="text-sm text-muted-foreground">{copy.escrow}</p>
      {order.entitlementId && order.status === 'FUNDED' ? (
        <Button
          nativeButton={false}
          render={
            <Link
              to={`/services/${order.serviceId}?versionId=${order.serviceVersionId}`}
            />
          }
        >
          {copy.run}
        </Button>
      ) : order.status === 'OPEN' ? (
        <Button
          disabled={!data.features.checkout || payment.status !== 'idle'}
          onClick={() => void pay()}
        >
          {payment.status === 'signing'
            ? copy.sign
            : payment.status === 'pending'
              ? copy.pending
              : copy.buy}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">
          {order.status === 'PAYMENT_PENDING' ? copy.pending : order.status}
        </p>
      )}
      <Button appearance="outline" onClick={() => void refresh()}>
        {copy.retry}
      </Button>
      <section className="space-y-3 border-t border-border-subtle pt-5">
        <h2 className="font-semibold">{copy.refund}</h2>
        <p className="text-sm text-muted-foreground">{copy.refundWindow}</p>
        {order.escrow && (
          <p className="text-sm">
            {copy.fundsState}: {order.escrow.status} · {order.escrow.holdStatus}
          </p>
        )}
        {order.escrow?.refundRequestUntil && (
          <p className="text-sm">
            {copy.refundUntil}:{' '}
            <time dateTime={order.escrow.refundRequestUntil}>
              {new Intl.DateTimeFormat(data.language, {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'UTC',
              }).format(new Date(order.escrow.refundRequestUntil))}{' '}
              UTC
            </time>
          </p>
        )}
        <TextArea
          aria-label={copy.refundReason}
          placeholder={copy.refundReason}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <Button
          disabled={busy || reason.trim().length < 3 || !canRefund}
          appearance="outline"
          onClick={() => void refund()}
        >
          {copy.refund}
        </Button>
        {message && <p role="status">{message}</p>}
      </section>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';

export default function ServiceOrderPage() {
  const data = useLoaderData<typeof loader>();
  const identity = data.payload as {
    id?: string;
    versionId?: string;
    service?: { id: string; versionId: string };
  };
  return (
    <ServiceOrderPageContent
      key={
        identity.service
          ? `${identity.service.id}:${identity.service.versionId}`
          : `${identity.id}:${identity.versionId ?? ''}`
      }
    />
  );
}
