import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type PaywallCardStage,
  PaywallPurchaseCard,
} from '~/components/domain/post/paywall/paywall-purchase-card';
import { usePaywallReaderCopy } from '~/components/domain/post/paywall/paywall-reader-copy';
import { usePaywallSaleState } from '~/components/domain/post/paywall/use-paywall-sale-state';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  isWalletRequestCancelled,
  PaywallPaymentPendingError,
  PaywallPaymentRejectedError,
  useX402BoutletPayment,
} from '~/hooks/use-web3/use-x402-boutlet-payment';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';
import {
  createPaywallContentActions,
  createPublicPaywallContentActions,
} from '~/lib/posts/paywall-content';
import type { PaywallInventory } from '~/lib/posts/paywall-inventory';
import {
  type PaywallReservation,
  paywallReservationTerminal,
} from '~/lib/posts/paywall-reservation';
import { getPaywallSaleState } from '~/lib/posts/paywall-sale-status';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { RenderFilesById } from '../../types/post-renderer.types';
import { resolvePostImage } from '../../utils/post-media';

interface Props {
  lockedPaywall: LockedPaywall;
  filesById?: RenderFilesById;
  presentation?: 'article' | 'feed';
  className?: string;
}

export function PostLockedPaywall(props: Props) {
  const { user, lang } = useRootLoaderData();
  const [loginRequested, setLoginRequested] = useState(false);
  return (
    <PaywallPurchaseSession
      key={`${props.lockedPaywall.postId}:${props.lockedPaywall.key}:${user?.id ?? 'anonymous'}`}
      {...props}
      viewerId={user?.id ?? null}
      language={lang}
      initialStage={loginRequested && user ? 'options' : 'preview'}
      onLogin={() => {
        setLoginRequested(true);
        openLoginDialog();
      }}
    />
  );
}

/** Keep the operation tied to the viewer who started it. A successful payment
 * updates only that viewer's existing resource caches, never a new login session. */
function PaywallPurchaseSession({
  lockedPaywall,
  filesById = {},
  presentation,
  className,
  viewerId,
  language,
  initialStage,
  onLogin,
}: Props & {
  viewerId: string | null;
  language: string;
  initialStage: 'preview' | 'options';
  onLogin: () => void;
}) {
  const client = useQueryClient();
  const copy = usePaywallReaderCopy();
  const {
    status,
    paymentPaywallContent,
    reloadPaywallContent,
    checkPaywallReservation,
    cancelPaywallReservation,
  } = useX402BoutletPayment({ viewerId });
  const limited = lockedPaywall.limitedSaleEnabled && lockedPaywall.maxSupply != null;
  const [inventory, setInventory] = useState<PaywallInventory | null>();
  const [reservation, setReservation] = useState<PaywallReservation | null>(null);
  const [reservationSeconds, setReservationSeconds] = useState<number | null>(null);
  const [checkingInventory, setCheckingInventory] = useState(false);
  const inventoryRequest = useRef(0);
  const submittedReservationId = useRef<string | null>(null);
  const saleState = usePaywallSaleState(lockedPaywall);
  const [serverClosed, setServerClosed] = useState(false);
  const [publicRefreshing, setPublicRefreshing] = useState(false);
  const publicInFlight = useRef<Promise<boolean> | null>(null);
  const options = lockedPaywall.options.filter((option) => option.isActive);
  const [optionId, setOptionId] = useState(
    options.find((option) => option.isDefault)?.id ?? options[0]?.id,
  );
  const [stage, setStage] = useState<PaywallCardStage>(initialStage);
  const [error, setError] = useState<string>();
  const [recovery, setRecovery] = useState<'content' | 'pending'>('content');
  const [retrying, setRetrying] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const pendingActions = useRef<ReturnType<typeof createPaywallContentActions> | null>(
    null,
  );
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const selectedOption =
    options.find((option) => option.id === optionId) ??
    options.find((option) => option.isDefault) ??
    options[0];
  const image = resolvePostImage(filesById[lockedPaywall.thumbnailFileId ?? '']);
  const thumbnailUrl =
    image.sources.find((source) => source.width >= 720)?.url ?? image.fullscreenUrl;
  const target = { postId: lockedPaywall.postId, key: lockedPaywall.key };
  const applyReservation = useCallback(
    (state: Awaited<ReturnType<typeof checkPaywallReservation>>) => {
      if (!mounted.current) return;
      inventoryRequest.current++;
      if (state.inventory !== undefined) setInventory(state.inventory);
      const current = state.reservation;
      if (current?.status === 'SETTLING') submittedReservationId.current = current.id;
      if (
        submittedReservationId.current &&
        (!current ||
          (current.id === submittedReservationId.current && current.status === 'HELD'))
      )
        return;
      if (current?.status !== 'SETTLING') submittedReservationId.current = null;
      setReservation(current);
      setReservationSeconds(
        current?.status === 'HELD'
          ? Math.max(0, Math.ceil((current.deadline - Date.now()) / 1000))
          : null,
      );
    },
    [],
  );
  const refreshInventory = useCallback(async () => {
    if (!limited || !viewerId) return;
    const sequence = ++inventoryRequest.current;
    const state = await checkPaywallReservation({
      postId: lockedPaywall.postId,
      key: lockedPaywall.key,
    }).catch(() => null);
    if (!state || !mounted.current || sequence !== inventoryRequest.current) return;
    applyReservation(state);
    if (!inFlight.current && state.reservation?.status === 'SETTLING') {
      setRecovery('pending');
      setStage('recovery');
    } else if (!inFlight.current && state.reservation?.status === 'COMPLETED') {
      setRecovery('content');
      setStage('recovery');
    }
  }, [
    applyReservation,
    checkPaywallReservation,
    limited,
    viewerId,
    lockedPaywall.postId,
    lockedPaywall.key,
  ]);

  useEffect(() => {
    if (!limited || !viewerId) return;
    const refresh = () => {
      if (!inFlight.current) void refreshInventory();
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [limited, viewerId, refreshInventory]);

  useEffect(() => {
    if (reservation?.status !== 'HELD') return;
    let expiryChecked = false;
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((reservation.deadline - Date.now()) / 1000),
      );
      setReservationSeconds(remaining);
      if (!remaining && !expiryChecked) {
        expiryChecked = true;
        void refreshInventory();
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [reservation, refreshInventory]);

  async function cancelReservation() {
    if (reservation?.status !== 'HELD' || checkingInventory) return;
    const id = reservation.id;
    setCheckingInventory(true);
    try {
      const state = await cancelPaywallReservation(target, id);
      if (!mounted.current) return;
      applyReservation(state);
      if (state.reservation?.status === 'SETTLING') {
        setRecovery('pending');
        if (!inFlight.current) setStage('recovery');
      } else if (state.reservation?.status === 'COMPLETED') {
        setRecovery('content');
        if (!inFlight.current) setStage('recovery');
      } else if (paywallReservationTerminal(state.reservation?.status)) {
        setError(copy.reservationCancelled);
        if (!inFlight.current) setStage('options');
      }
    } catch {
      if (mounted.current) setError(copy.retryFailed);
    } finally {
      if (mounted.current) setCheckingInventory(false);
    }
  }

  const refreshPublic = useCallback((): Promise<boolean> => {
    if (!lockedPaywall.freeUnlockEnabled || !lockedPaywall.freeUnlockAt)
      return Promise.resolve(false);
    if (publicInFlight.current) return publicInFlight.current;
    const actions = createPublicPaywallContentActions(
      client,
      { viewerId, language },
      {
        postId: lockedPaywall.postId,
        key: lockedPaywall.key,
      },
    );
    if (!actions.isCurrent()) return Promise.resolve(false);
    if (mounted.current) setPublicRefreshing(true);
    const request = actions
      .refresh()
      .catch(() => false)
      .finally(() => {
        if (publicInFlight.current === request) publicInFlight.current = null;
        if (mounted.current && actions.isCurrent()) setPublicRefreshing(false);
      });
    publicInFlight.current = request;
    return request;
  }, [
    client,
    viewerId,
    language,
    lockedPaywall.postId,
    lockedPaywall.key,
    lockedPaywall.freeUnlockEnabled,
    lockedPaywall.freeUnlockAt,
  ]);

  useEffect(() => {
    if (saleState.state !== 'public') return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let attempt = 0;
    const delays = [2_000, 5_000, 15_000, 30_000, 60_000];
    const run = async () => {
      if (cancelled || running) return;
      running = true;
      const updated = await refreshPublic();
      running = false;
      if (!cancelled && !updated && attempt < delays.length)
        timer = setTimeout(() => void run(), delays[attempt++]);
    };
    const resume = () => {
      if (document.visibilityState !== 'visible') return;
      if (timer) clearTimeout(timer);
      attempt = 0;
      void run();
    };
    void run();
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [saleState.state, refreshPublic]);

  const unlock = useCallback(
    async (
      data: Awaited<ReturnType<typeof reloadPaywallContent>>,
      actions: ReturnType<typeof createPaywallContentActions>,
    ) => {
      if (!actions.isCurrent()) return;
      // The immediate bundle opens the section; canonical detail refresh supplies
      // complete translation/media data. A failed refresh must never re-lock it.
      const merged = await actions.merge(data);
      if (merged) {
        // Publish confirmed content immediately. Translation/media refresh is
        // supplemental and must not delay opening or turn success into recovery.
        void actions.refresh().catch(() => {});
        return;
      }
      if (!(await actions.refresh())) throw new Error('paywall-content-unavailable');
    },
    [],
  );

  async function pay() {
    const currentSale = getPaywallSaleState(lockedPaywall);
    if (serverClosed || currentSale.state !== 'selling') {
      if (currentSale.state === 'public') await refreshPublic();
      return;
    }
    if (!viewerId) return onLogin();
    if (inFlight.current || !selectedOption) return;
    inFlight.current = true;
    inventoryRequest.current++;
    const actions = createPaywallContentActions(client, { viewerId, language }, target);
    pendingActions.current = actions;
    setError(undefined);
    setStage('loading');
    let confirmed = false;
    try {
      const data = await paymentPaywallContent({
        ...target,
        option: selectedOption,
        limited,
        onReservation: applyReservation,
      });
      confirmed = true;
      await unlock(data, actions);
    } catch (cause) {
      if (!mounted.current || !actions.isCurrent()) return;
      if (
        cause instanceof PaywallPaymentRejectedError &&
        cause.reason === 'PAYWALL_SALE_ENDED'
      ) {
        setServerClosed(true);
        setStage('preview');
        void refreshPublic();
      } else if (cause instanceof PaywallPaymentPendingError || confirmed) {
        setRecovery(confirmed ? 'content' : 'pending');
        setStage('recovery');
      } else {
        setStage('options');
        const reason = cause instanceof PaywallPaymentRejectedError ? cause.reason : '';
        if (limited) void refreshInventory();
        const paymentErrors: Record<string, string> = {
          PAYWALL_SOLD_OUT: copy.inventorySoldOut,
          PAYWALL_RESERVED: copy.inventoryReservedHint,
          PAYWALL_RESERVATION_EXPIRED: copy.reservationExpired,
          PAYWALL_RESERVATION_CANCELED: copy.reservationCancelled,
          'Payment challenge has expired': copy.reservationExpired,
          'Payment authorization has expired': copy.reservationExpired,
          facilitator_unavailable: copy.serviceUnavailable,
        };
        setError(
          paymentErrors[reason] ??
            (isWalletRequestCancelled(cause) ? copy.cancelled : copy.failed),
        );
      }
    } finally {
      inFlight.current = false;
    }
  }

  const retry = useCallback(
    async (automatic = false): Promise<boolean> => {
      if (!viewerId || inFlight.current) return false;
      const target = { postId: lockedPaywall.postId, key: lockedPaywall.key };
      const actions =
        pendingActions.current ??
        createPaywallContentActions(client, { viewerId, language }, target);
      if (!actions.isCurrent()) return true;
      inFlight.current = true;
      if (!automatic) {
        setRetrying(true);
        setError(undefined);
      }
      try {
        // Read-only recovery: this path never requests a wallet signature or pays.
        const data = await reloadPaywallContent(target);
        if (mounted.current && actions.isCurrent()) setRecovery('content');
        await unlock(data, actions);
        return true;
      } catch {
        if (!mounted.current || !actions.isCurrent()) return true;
        const state =
          limited && recovery === 'pending'
            ? await checkPaywallReservation(target, reservation?.id).catch(() => null)
            : null;
        if (!mounted.current || !actions.isCurrent()) return true;
        if (state) applyReservation(state);
        if (state && paywallReservationTerminal(state.reservation?.status)) {
          setStage('options');
          setError(
            state.reservation?.status === 'EXPIRED'
              ? copy.reservationExpired
              : copy.failed,
          );
          return true;
        }
        if (!automatic) setError(copy.retryFailed);
        return false;
      } finally {
        inFlight.current = false;
        if (!automatic && mounted.current) setRetrying(false);
      }
    },
    [
      applyReservation,
      checkPaywallReservation,
      client,
      copy.failed,
      copy.reservationExpired,
      copy.retryFailed,
      language,
      limited,
      lockedPaywall.key,
      lockedPaywall.postId,
      recovery,
      reloadPaywallContent,
      reservation?.id,
      unlock,
      viewerId,
    ],
  );

  useEffect(() => {
    if (
      !limited ||
      !viewerId ||
      stage !== 'recovery' ||
      (recovery !== 'pending' && reservation?.status !== 'COMPLETED')
    )
      return;
    const delays = [0, 2_000, 5_000, 15_000, 30_000, 60_000];
    let attempt = 0;
    let active = true;
    let running = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (!active || running || document.visibilityState !== 'visible') return;
      running = true;
      const done = await retry(true);
      running = false;
      if (active && !done && attempt < delays.length)
        timer = setTimeout(() => void run(), delays[attempt++]);
    };
    const resume = () => {
      if (document.visibilityState !== 'visible') return;
      if (timer) clearTimeout(timer);
      attempt = 0;
      void run();
    };
    void run();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('focus', resume);
    };
  }, [limited, recovery, reservation?.status, retry, stage, viewerId]);

  return (
    <PaywallPurchaseCard
      title={lockedPaywall.title}
      description={lockedPaywall.description}
      thumbnailUrl={thumbnailUrl}
      structurePreview={lockedPaywall.preview}
      sale={lockedPaywall}
      saleEnded={serverClosed}
      inventory={inventory === undefined ? lockedPaywall.inventory : inventory}
      maxSupply={limited ? lockedPaywall.maxSupply : null}
      reservationSeconds={reservationSeconds}
      onCancelReservation={
        reservation?.status === 'HELD' ? () => void cancelReservation() : undefined
      }
      checkingInventory={checkingInventory}
      onCheckInventory={() => {
        if (!viewerId) return onLogin();
        if (checkingInventory) return;
        setCheckingInventory(true);
        void refreshInventory().finally(() => {
          if (mounted.current) setCheckingInventory(false);
        });
      }}
      onRefresh={() => void refreshPublic()}
      refreshing={publicRefreshing}
      options={options}
      optionId={selectedOption?.id}
      stage={
        stage === 'loading' && ['connecting', 'signing', 'settle'].includes(status)
          ? (status as PaywallCardStage)
          : stage
      }
      error={error}
      recovery={recovery}
      retrying={retrying}
      signedIn={!!viewerId}
      onOptionChange={setOptionId}
      onPurchase={() => {
        const currentSale = getPaywallSaleState(lockedPaywall);
        if (serverClosed || currentSale.state !== 'selling') {
          if (currentSale.state === 'public') void refreshPublic();
          return;
        }
        if (!viewerId) return onLogin();
        setError(undefined);
        setStage('options');
      }}
      onBack={() => {
        setError(undefined);
        setStage('preview');
      }}
      onPay={() => void pay()}
      onRetry={() => void retry()}
      presentation={presentation}
      className={className}
    />
  );
}
