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
import { getPaywallSaleState } from '~/lib/posts/paywall-sale-status';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { RenderFilesById } from '../../types/post-renderer.types';
import { resolvePostImage } from '../../utils/post-media';

interface Props {
  lockedPaywall: LockedPaywall;
  filesById?: RenderFilesById;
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
  const { status, paymentPaywallContent, reloadPaywallContent } = useX402BoutletPayment({
    viewerId,
  });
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

  async function unlock(
    data: Awaited<ReturnType<typeof reloadPaywallContent>>,
    actions: ReturnType<typeof createPaywallContentActions>,
  ) {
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
  }

  async function pay() {
    const currentSale = getPaywallSaleState(lockedPaywall);
    if (serverClosed || currentSale.state !== 'selling') {
      if (currentSale.state === 'public') await refreshPublic();
      return;
    }
    if (!viewerId) return onLogin();
    if (inFlight.current || !selectedOption) return;
    inFlight.current = true;
    const actions = createPaywallContentActions(client, { viewerId, language }, target);
    pendingActions.current = actions;
    setError(undefined);
    setStage('loading');
    let confirmed = false;
    try {
      const data = await paymentPaywallContent({ ...target, option: selectedOption });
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
        setError(
          cause instanceof PaywallPaymentRejectedError &&
            cause.reason === 'facilitator_unavailable'
            ? copy.serviceUnavailable
            : isWalletRequestCancelled(cause)
              ? copy.cancelled
              : copy.failed,
        );
      }
    } finally {
      inFlight.current = false;
    }
  }

  async function retry() {
    if (!viewerId || inFlight.current) return;
    const actions =
      pendingActions.current ??
      createPaywallContentActions(client, { viewerId, language }, target);
    if (!actions.isCurrent()) return;
    inFlight.current = true;
    setRetrying(true);
    setError(undefined);
    try {
      // Read-only recovery: this path never requests a wallet signature or pays.
      const data = await reloadPaywallContent(target);
      if (mounted.current && actions.isCurrent()) setRecovery('content');
      await unlock(data, actions);
    } catch {
      if (mounted.current && actions.isCurrent()) setError(copy.retryFailed);
    } finally {
      inFlight.current = false;
      if (mounted.current) setRetrying(false);
    }
  }

  return (
    <PaywallPurchaseCard
      title={lockedPaywall.title}
      description={lockedPaywall.description}
      thumbnailUrl={thumbnailUrl}
      structurePreview={lockedPaywall.preview}
      sale={lockedPaywall}
      saleEnded={serverClosed}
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
      className={className}
    />
  );
}
