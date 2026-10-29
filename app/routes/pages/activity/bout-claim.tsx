import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useLoaderData } from 'react-router';

import {
  BOUT_CLAIM_HEADERS,
  boutClaimLoader,
} from '~/.server/controllers/activity/bout-claim.controller';
import { ConnectWalletDialog } from '~/components/domain/user/wallets/connect-wallet-dialog';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import { toast } from '~/components/ui/primitives/toast';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { forceActivityReload } from '~/lib/activity/activity-cache';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { getListSession, LIST_SESSION_RESET_EVENT } from '~/lib/lists/list-session';
import {
  BoutClaimError,
  boutClaimIdempotencyKey,
  claimAvailableBoutRewards,
  isBoutClaimPending,
  loadBoutClaimSummary,
} from '~/lib/rewards/bout-claim';
import { refreshUserAccounts } from '~/lib/users/user-accounts-cache';

import { ActivityLogin } from './activity-content';
import { BoutClaimForm } from './bout-claim-form';

export const loader = boutClaimLoader;
export const handle = pageSeoRouteHandle;
export const meta = () => [];
export const headers = () => BOUT_CLAIM_HEADERS;

function BoutClaimScreen({ viewerId }: { viewerId: string }) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const [generation] = useState(() => getListSession(client).generation);
  const [sessionChanged, setSessionChanged] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [connectOpen, setConnectOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recipientLocked, setRecipientLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ accepted: number; total: number } | null>(
    null,
  );
  const active = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const queryKey = [
    'lists',
    'bout-claim',
    'giwa-sepolia',
    { viewerId, generation },
  ] as const;
  const current = () => {
    const state = getListSession(client);
    return (
      mounted.current &&
      state.generation === generation &&
      (!state.session || state.session.viewerId === viewerId)
    );
  };
  useEffect(() => {
    mounted.current = true;
    const reset = () => {
      active.current?.abort();
      setSessionChanged(true);
    };
    window.addEventListener(LIST_SESSION_RESET_EVENT, reset);
    return () => {
      mounted.current = false;
      active.current?.abort();
      window.removeEventListener(LIST_SESSION_RESET_EVENT, reset);
    };
  }, []);
  const query = useQuery({
    queryKey,
    enabled: !sessionChanged,
    queryFn: async ({ signal }) => {
      if (!current()) throw new Error('session-changed');
      const result = await loadBoutClaimSummary(signal);
      if (!current()) throw new Error('session-changed');
      return result;
    },
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) =>
      !busy &&
      !(
        query.state.error instanceof BoutClaimError &&
        [401, 403].includes(query.state.error.status ?? 0)
      ) &&
      query.state.data &&
      isBoutClaimPending(query.state.data)
        ? query.state.error
          ? Math.min(30_000, 3_000 * 2 ** Math.min(4, query.state.errorUpdateCount))
          : 3_000
        : false,
    refetchIntervalInBackground: false,
  });
  const summary = query.data;
  const selectedId = recipientLocked
    ? accountId
    : summary?.wallets.some((wallet) => wallet.id === accountId)
      ? accountId
      : (summary?.wallets.find((wallet) => wallet.isPrimary)?.id ??
        summary?.wallets[0]?.id ??
        '');
  const confirmed = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!summary) return;
    const next = new Set(
      summary.rewards
        .filter((reward) => reward.status === 'CONFIRMED')
        .map((reward) => reward.rewardId),
    );
    if (confirmed.current && [...next].some((id) => !confirmed.current!.has(id))) {
      forceActivityReload(client);
      toast.add({ title: ui('activity.claimSuccess'), tone: 'success' });
    }
    confirmed.current = next;
  }, [client, summary, ui]);
  const submit = async (retryRewardId?: string, retryAccountId?: string) => {
    const recipientId = retryAccountId ?? selectedId;
    if (
      !summary ||
      busy ||
      active.current ||
      !recipientId ||
      !current() ||
      (recipientLocked && recipientId !== accountId)
    )
      return;
    const controller = new AbortController();
    active.current = controller;
    setAccountId(recipientId);
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      await client.cancelQueries({ queryKey });
      if (!current()) return;
      await claimAvailableBoutRewards({
        accountId: recipientId,
        retryRewardId,
        signal: controller.signal,
        isCurrent: current,
        key: async (rewardId, retryAuthorizationId) => {
          let storage: Storage | undefined;
          try {
            storage = window.sessionStorage;
          } catch {
            /* Storage can be disabled. */
          }
          return boutClaimIdempotencyKey(
            viewerId,
            rewardId,
            recipientId,
            storage,
            undefined,
            retryAuthorizationId,
          );
        },
        onProgress: (accepted, total, latest) => {
          if (!current()) return;
          setProgress({ accepted, total });
          client.setQueryData(queryKey, latest);
          forceActivityReload(client);
        },
      });
      if (current()) setRecipientLocked(false);
    } catch (cause) {
      if (current() && !controller.signal.aborted) {
        // An ambiguous response must retry the same recipient and request key.
        const definiteRejection =
          cause instanceof BoutClaimError &&
          cause.status !== undefined &&
          cause.status >= 400 &&
          cause.status < 500 &&
          ![408, 429].includes(cause.status);
        setRecipientLocked(!definiteRejection);
        setError(ui('activity.claimRequestFailed'));
        void query.refetch();
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (current()) setBusy(false);
    }
  };
  if (
    sessionChanged ||
    !current() ||
    (query.error instanceof BoutClaimError &&
      [401, 403].includes(query.error.status ?? 0))
  )
    return <p role="alert">{ui('activity.claimSessionChanged')}</p>;
  if (!summary)
    return (
      <div className="space-y-3" role="status">
        <p>{ui(query.isError ? 'activity.claimLoadFailed' : 'activity.claimLoading')}</p>
        {query.isError && (
          <Button appearance="outline" onClick={() => void query.refetch()}>
            {ui('activity.retry')}
          </Button>
        )}
      </div>
    );
  return (
    <>
      {query.isError && (
        <p role="alert" className="mb-4 text-sm text-danger-text">
          {ui('activity.claimRefreshFailed')}
        </p>
      )}
      <BoutClaimForm
        summary={summary}
        accountId={selectedId}
        onAccountChange={setAccountId}
        onConnect={() => setConnectOpen(true)}
        onSubmit={() => void submit()}
        onRetry={(rewardId, walletId) => void submit(rewardId, walletId)}
        onRefresh={() => void query.refetch()}
        busy={busy}
        recipientLocked={recipientLocked}
        refreshing={query.isFetching}
        error={error}
        progress={progress}
      />
      <ConnectWalletDialog
        userId={viewerId}
        open={connectOpen}
        onOpenChange={setConnectOpen}
        onConnected={async () => {
          if (!current()) return;
          await refreshUserAccounts(client, viewerId, generation);
          if (current()) await query.refetch();
        }}
      />
    </>
  );
}

export default function BoutClaimPage() {
  const { viewerId } = useLoaderData<typeof loader>();
  const root = useRootLoaderData();
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const allowed = !!viewerId && root?.user?.id === viewerId;
  return (
    <section
      className="@container mx-auto max-w-3xl space-y-5"
      aria-label={ui('activity.claimTitle')}
    >
      <PageSeo
        title={ui('activity.claimMetaTitle')}
        description={ui('activity.claimDescription')}
        locale={language}
        robots="noindex,nofollow"
      />
      <Link
        to="/activity"
        className="inline-block text-sm text-muted-foreground hover:underline"
      >
        ← {ui('activity.backToActivity')}
      </Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{ui('activity.claimTitle')}</h1>
        <p className="text-sm text-muted-foreground">
          GIWA Sepolia · {ui('activity.claimTestnet')}
        </p>
      </header>
      {allowed ? (
        <BoutClaimScreen key={viewerId} viewerId={viewerId} />
      ) : (
        <ActivityLogin />
      )}
    </section>
  );
}
