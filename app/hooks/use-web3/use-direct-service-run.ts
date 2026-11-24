import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { paywallReaderCopy } from '~/components/domain/post/paywall/paywall-reader-copy';
import { toast } from '~/components/ui/primitives/toast';
import { useServiceDeliveryEvents } from '~/hooks/use-service-delivery-events';
import { buyerCopy } from '~/lib/paid-services/buyer';
import { ServiceApiError } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText } from '~/lib/paid-services/delivery';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import {
  type DirectBody,
  directFailed,
  directPublished,
  type DirectStatus,
  getDirectStatus,
  hasSavedResult,
  postDirect,
  reconcileDirectRun,
  type SignedDelivery,
  verifyDirectQuote,
  waitingForRefund,
} from '~/lib/paid-services/direct';
import type { ServicePlanDto } from '~/lib/paid-services/types';
import { WalletConnectionCancelled } from '~/lib/web3/external-wallet-controller';

import { useServiceSigner } from './use-service-payment';
import { isWalletRequestCancelled } from './utils/paywall-payment';

type Pending = Pick<DirectStatus, 'orderId' | 'requestId'> & { planId: string };
function loadPending(key: string): Pending | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    return data &&
      ['orderId', 'requestId', 'planId'].every(
        (field) =>
          typeof data[field] === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(data[field]),
      )
      ? data
      : null;
  } catch {
    return null;
  }
}
function storePending(key: string, pending: Pending | null, expectedId?: string) {
  try {
    if (pending) sessionStorage.setItem(key, JSON.stringify(pending));
    else if (expectedId && loadPending(key)?.requestId === expectedId)
      sessionStorage.removeItem(key);
  } catch {
    /* The current page and the buyer’s order history can still track this request. */
  }
}

export function useDirectServiceRun(
  serviceId: string,
  serviceVersionId: string,
  viewerId: string | null,
  language: string,
) {
  const signer = useServiceSigner();
  const storageKey = `direct-service:${viewerId}:${serviceId}:${serviceVersionId}`;
  const [pending, setPending] = useState<Pending | null>(null);
  const [restored, setRestored] = useState(false);
  const [phase, setPhase] = useState<'preparing' | 'signing' | 'delivering' | null>(null);
  const [error, setError] = useState('');
  const [initial, setInitial] = useState<DirectStatus | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  const unsigned = useRef<{ fingerprint: string; key: string } | null>(null);
  const delivery = useRef<SignedDelivery | null>(null);
  const initiatedHere = useRef(false);
  const checkoutToast = useRef<{ id: string; settled: boolean } | null>(null);
  const dismissCheckoutToast = useCallback(() => {
    if (checkoutToast.current) toast.close(checkoutToast.current.id);
    checkoutToast.current = null;
  }, []);
  const checkout = paywallReaderCopy(language);
  const copy = serviceCopy(language);
  const buyer = buyerCopy(language);
  const text = serviceDetailCopy(language);

  useEffect(() => {
    alive.current = true;
    const marker = viewerId ? loadPending(storageKey) : null;
    setPending(marker);
    setRestored(!marker);
    return () => {
      alive.current = false;
      dismissCheckoutToast();
      delivery.current = null;
    };
  }, [dismissCheckoutToast, storageKey, viewerId]);

  const tracking = useQuery({
    queryKey: ['direct-service-status', viewerId, pending?.requestId],
    enabled: !!viewerId && !!pending,
    queryFn: async ({ signal }) => {
      if (phase === 'delivering') return getDirectStatus(pending!.requestId, signal);
      const replay = delivery.current;
      const result = await reconcileDirectRun(
        serviceId,
        pending!.requestId,
        replay,
        signal,
      );
      if (
        result.status.paymentStatus !== 'payment_required' ||
        (replay && Date.now() >= replay.expires)
      )
        delivery.current = null;
      return result;
    },
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchInterval: ({ state: { data, error } }) => {
      if (
        data?.status &&
        (directPublished(data.status) ||
          (directFailed(data.status) && !waitingForRefund(data.status)))
      )
        return false;
      if (error instanceof ServiceApiError && [401, 403, 404].includes(error.status))
        return false;
      return data?.retryMs ?? 4_000;
    },
  });
  useServiceDeliveryEvents(
    restored &&
      pending &&
      !directPublished(tracking.data?.status) &&
      !(directFailed(tracking.data?.status) && !waitingForRefund(tracking.data?.status))
      ? 'x402/service-requests/' + pending.requestId + '/events'
      : null,
    tracking.refetch,
  );
  // A confirmed POST may arrive before the next subscription/poll response.
  const latestStatus =
    initial?.paymentStatus === 'funded' &&
    tracking.data?.status.paymentStatus !== 'funded'
      ? initial
      : (tracking.data?.status ?? initial);
  const published = directPublished(latestStatus);
  // Keep a result reached during this visit visible, but stop restoring it on later visits.
  useEffect(() => {
    if (!pending || (!restored && !(tracking.isFetchedAfterMount && tracking.isSuccess)))
      return;
    if (published) storePending(storageKey, null, pending.requestId);
    if (!restored) {
      if (published) setPending(null);
      setRestored(true);
    }
  }, [
    pending,
    published,
    restored,
    storageKey,
    tracking.isFetchedAfterMount,
    tracking.isSuccess,
  ]);

  const restoreError = tracking.isFetchedAfterMount && tracking.isError;
  const activePending = restored || restoreError ? pending : null;
  const status = restored ? latestStatus : null;
  const saved = hasSavedResult(status);
  const failed = directFailed(status);
  const finished = directPublished(status) || failed;
  const funded = status?.paymentStatus === 'funded';
  const paymentText = deliveryText(language);
  const paidTitle = paymentText('paid');
  function progressLabel() {
    if (phase === 'preparing') return text.preparing;
    if (phase === 'signing') return checkout.signing;
    if (saved) return text.saved;
    if (failed) return status.paymentStatus === 'expired' ? buyer.expired : copy.failed;
    if (!activePending) return '';
    if (tracking.isError) return text.reconnecting;
    if (status?.paymentStatus !== 'funded')
      return status?.paymentPhase === 'mined'
        ? paymentText('mined')
        : buyer.paymentPending;
    return status.runStatus === 'validating' || status.runStatus === 'succeeded'
      ? text.saving
      : text.running;
  }
  const progress = progressLabel();

  useEffect(() => {
    if (!progress || !initiatedHere.current) return;
    const current = checkoutToast.current;
    if (funded || failed) {
      if (current && !current.settled) {
        toast.update(current.id, {
          title: funded ? paidTitle : progress,
          type: funded ? 'success' : 'error',
          timeout: 4500,
        });
        current.settled = true;
      }
    } else if (current && !current.settled) {
      toast.update(current.id, { title: progress, type: 'loading', timeout: 0 });
    } else if (!finished) {
      dismissCheckoutToast();
      checkoutToast.current = {
        id: toast.add({ title: progress, type: 'loading', timeout: 0 }),
        settled: false,
      };
    }
  }, [progress, failed, finished, funded, paidTitle, dismissCheckoutToast]);

  async function run(plan: ServicePlanDto, input: Record<string, unknown>) {
    if (!viewerId || !restored || busy.current || pending) return;
    busy.current = true;
    initiatedHere.current = true;
    dismissCheckoutToast();
    setPhase('preparing');
    setError('');
    setInitial(null);
    function remember(status: DirectStatus) {
      const marker = {
        requestId: status.requestId,
        orderId: status.orderId,
        planId: plan.id,
      };
      storePending(storageKey, marker);
      setPending(marker);
      setInitial(status);
      unsigned.current = null;
    }
    try {
      const wallet = await signer.ensureConnection();
      signer.assertActive();
      const body: DirectBody = {
        serviceVersionId,
        planId: plan.id,
        locale: language,
        input,
        payerAddress: wallet.address,
      };
      const fingerprint = JSON.stringify(body);
      if (unsigned.current?.fingerprint !== fingerprint)
        unsigned.current = { fingerprint, key: crypto.randomUUID() };
      const { key } = unsigned.current;
      const quote = await postDirect(serviceId, body, key);
      signer.assertActive();
      if (quote.required === null) return remember(quote.status);
      const verified = verifyDirectQuote(
        quote.required,
        quote.status,
        serviceId,
        viewerId,
        body,
        plan,
      );
      setPhase('signing');
      const signature = await signer.sign(wallet, verified.order, verified.challenge);
      signer.assertActive();
      const header = verified.signatureHeader(signature);
      // Persist only the lookup IDs before delivery. A lost response must never open a second wallet prompt.
      remember(quote.status);
      delivery.current = {
        body,
        key,
        header,
        requestId: quote.status.requestId,
        expires: Date.parse(verified.challenge.expiresAt),
      };
      setPhase('delivering');
      try {
        const paid = await postDirect(serviceId, body, key, header);
        if (alive.current && paid.status.requestId === quote.status.requestId) {
          setInitial(paid.status);
          if (paid.status.paymentStatus !== 'payment_required') delivery.current = null;
        }
      } catch {
        /* Polling reconciles ambiguous delivery with the same request and authorization. */
      }
    } catch (cause) {
      if (!alive.current) return;
      const cancelled =
        cause instanceof WalletConnectionCancelled || isWalletRequestCancelled(cause);
      const expired = cause instanceof ServiceApiError && /EXPIRED/.test(cause.code);
      if (expired) unsigned.current = null;
      let message = copy.failed;
      if (cancelled) message = checkout.cancelled;
      else if (expired) message = buyer.expired;
      else if (cause instanceof ServiceApiError) {
        if (cause.status === 422) message = copy.checkInput;
        else if (cause.code === 'RUN_ALREADY_ACTIVE')
          message =
            cause.retryAfter && /^\d{1,6}$/.test(cause.retryAfter)
              ? text.busy(Number(cause.retryAfter))
              : text.active;
      }
      setError(message);
      const current = checkoutToast.current;
      if (current && !current.settled) {
        toast.update(current.id, { title: message, type: 'error', timeout: 4500 });
        current.settled = true;
      }
    } finally {
      busy.current = false;
      if (alive.current) setPhase(null);
    }
  }
  const newRun = useCallback(() => {
    if (!finished) return;
    storePending(storageKey, null, pending?.requestId);
    setPending(null);
    setInitial(null);
    setError('');
    initiatedHere.current = false;
    dismissCheckoutToast();
    delivery.current = null;
  }, [dismissCheckoutToast, finished, pending?.requestId, storageKey]);
  return {
    run,
    newRun,
    progress,
    restored,
    pending: activePending,
    status,
    saved,
    finished,
    phase,
    funded,
    failed,
    error,
    clearError: () => setError(''),
    locked: !!phase || !!activePending,
    checking: tracking.isError,
    refresh: tracking.refetch,
  };
}
