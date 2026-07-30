import type { PostCurationPositionStatus } from '@prisma/client';
import { CircleAlert, Loader } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { type Hex, parseUnits } from 'viem';

import { Network } from '~/common/network';
import type { SafePost } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { ScrollArea } from '~/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Separator } from '~/components/ui/separator';
import { Skeleton } from '~/components/ui/skeleton';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import {
  type CurationActionSubmission,
  type CurationPositionOperation,
  useCurationAction,
} from '~/hooks/use-web3/use-curation-action';
import { useCurationOnchainState } from '~/hooks/use-web3/use-curation-onchain-state';
import { useCurationStake } from '~/hooks/use-web3/use-curation-stake';
import {
  postCurationDetails,
  postCurationPositions,
} from '~/lib/api/curation/curation.api';
import type {
  CurationPositionListItem,
  CurationPositionOrder,
  PostCurationDetails,
} from '~/lib/api/curation/types/curation.types';
import { cn, formatAtomic, interpolate, truncateString } from '~/lib/utils';
import { timestampSecondsToIso } from '~/lib/web3/curation';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import { POST_CURATE_POSITION_ORDER_OPTIONS } from './data/post-curate-position-order-options';
import { POST_CURATE_POSITION_STATUS_OPTIONS } from './data/post-curate-position-status-options';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post?: SafePost;
}

type PositionStatusFilter = PostCurationPositionStatus | 'ALL';

function responseError(
  response: { data?: { error?: { message?: string } } },
  fallback: string,
) {
  return response.data?.error?.message || fallback;
}

function formatDate(value: string | null | undefined, locale: string) {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function PostCurateDialog({ open, onOpenChange, post }: Props) {
  const { lang, t, user } = useRootLoaderData();
  const navigate = useNavigate();
  const toast = useToast();
  const { setLoginOpen } = useSideBarStore();
  const { setLoginOpen: setLoginOpenMenu } = useSideMenuStore();
  const {
    stake,
    step: stakeStep,
    isPending: isStakePending,
    reset: resetStake,
  } = useCurationStake();
  const {
    execute: executeAction,
    step: actionStep,
    operation: pendingOperation,
    isPending: isActionPending,
    reset: resetAction,
  } = useCurationAction();

  const [details, setDetails] = useState<PostCurationDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [positions, setPositions] = useState<CurationPositionListItem[]>([]);
  const [positionsCursor, setPositionsCursor] = useState<string | null>(null);
  const [positionsLoading, setPositionsLoading] = useState(false);
  const [positionsError, setPositionsError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<PositionStatusFilter>('ALL');
  const [orderBy, setOrderBy] = useState<CurationPositionOrder>('desc');
  const [stakeAmount, setStakeAmount] = useState('');
  const [submittedTxHash, setSubmittedTxHash] = useState<Hex | null>(null);
  const [actionSubmission, setActionSubmission] =
    useState<CurationActionSubmission | null>(null);
  const [actionNow, setActionNow] = useState(() => Date.now());
  const {
    state: onchainState,
    isLoading: onchainLoading,
    error: onchainError,
    refetch: refetchOnchain,
  } = useCurationOnchainState({
    details,
    enabled: open && Boolean(details?.enabled),
  });

  const positionStatusLabels: Record<PostCurationPositionStatus, string> = {
    ACTIVE: t.curate.positionStatus.active,
    WITHDRAWING: t.curate.positionStatus.withdrawing,
    EXITED: t.curate.positionStatus.exited,
    EMERGENCY_EXITED: t.curate.positionStatus.emergencyExited,
  };
  const poolStatusLabels: Record<string, string> = {
    UNREGISTERED: t.curate.poolStatus.unregistered,
    PENDING: t.curate.poolStatus.pending,
    REGISTERED: t.curate.poolStatus.registered,
    STALE: t.curate.poolStatus.stale,
  };
  const stakeStepLabels = {
    idle: t.curate.stakeStep.idle,
    connecting: t.curate.stakeStep.connecting,
    authorizing: t.curate.stakeStep.authorizing,
    'signing-permit': t.curate.stakeStep.signingPermit,
    submitting: t.curate.stakeStep.submitting,
    reporting: t.curate.stakeStep.reporting,
    submitted: t.curate.stakeStep.submitted,
  } as const;
  const actionStepLabels = {
    idle: null,
    connecting: t.curate.actionStep.connecting,
    preparing: t.curate.actionStep.preparing,
    submitting: t.curate.actionStep.submitting,
    reporting: t.curate.actionStep.reporting,
    submitted: t.curate.actionStep.submitted,
  } as const;

  const postId = post?.id;
  const hasPool = Boolean(post?.curationPool);

  const loadDetails = useCallback(
    async (signal?: AbortSignal) => {
      if (!postId || !hasPool) return;
      setDetailsLoading(true);
      setDetailsError(null);
      const response = await postCurationDetails(postId, { signal });
      if (signal?.aborted) return;
      if (response.ok === false) {
        setDetails(null);
        setDetailsError(responseError(response, t.curate.errors.loadPool));
        setDetailsLoading(false);
        return;
      }
      setDetails(response.data);
      setDetailsLoading(false);
    },
    [hasPool, postId, t.curate.errors.loadPool],
  );

  const loadPositions = useCallback(
    async ({
      append = false,
      cursor,
      signal,
    }: {
      append?: boolean;
      cursor?: string | null;
      signal?: AbortSignal;
    } = {}) => {
      if (!postId || !hasPool) return;
      setPositionsLoading(true);
      setPositionsError(null);
      const response = await postCurationPositions(postId, {
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        orderBy,
        limit: 20,
        cursor,
        signal,
      });
      if (signal?.aborted) return;
      if (response.ok === false) {
        setPositionsError(responseError(response, t.curate.errors.loadPositions));
        setPositionsLoading(false);
        return;
      }
      setPositions((current) =>
        append ? [...current, ...response.data.items] : response.data.items,
      );
      setPositionsCursor(response.data.cursor);
      setPositionsLoading(false);
    },
    [hasPool, orderBy, postId, statusFilter, t.curate.errors.loadPositions],
  );

  useEffect(() => {
    if (!open || !postId || !hasPool) return;
    const controller = new AbortController();
    void loadDetails(controller.signal);
    return () => controller.abort();
  }, [hasPool, loadDetails, open, postId]);

  useEffect(() => {
    if (!open || !postId || !hasPool) return;
    const controller = new AbortController();
    setPositions([]);
    setPositionsCursor(null);
    void loadPositions({ signal: controller.signal });
    return () => controller.abort();
  }, [hasPool, loadPositions, open, postId]);

  useEffect(() => {
    if (open) return;
    setStakeAmount('');
    setSubmittedTxHash(null);
    setActionSubmission(null);
    resetStake();
    resetAction();
  }, [open, resetAction, resetStake]);

  const decimals = onchainState?.limits.tokenDecimals ?? details?.pool.tokenDecimals ?? 6;
  const totalPrincipal =
    onchainState?.pool.totalPrincipalAtomic.toString() ??
    details?.pool.totalPrincipalAtomic ??
    post?.curationPool?.totalPrincipalAtomic;
  const activeStakerCount =
    onchainState?.pool.activeStakerCount.toString() ??
    details?.pool.activeStakerCount ??
    post?.curationPool?.activeStakerCount ??
    0;
  const poolStatus = details?.pool.status ?? post?.curationPool?.status;
  const accruedRewards =
    details?.pool.curatorAccruedAtomic ?? post?.curationPool?.curatorAccruedAtomic;

  const stakeBounds = useMemo(() => {
    if (!onchainState) return null;
    return {
      min: onchainState.limits.minStakeAtomic,
      max: onchainState.limits.maxStakePerPositionAtomic,
    };
  }, [onchainState]);

  const handleLogin = () => {
    onOpenChange(false);
    setLoginOpen(true);
    setLoginOpenMenu(true);
  };

  const handleRegisterWallet = () => {
    if (!user) return handleLogin();
    onOpenChange(false);
    navigate(`/@${encodeURIComponent(user.handle)}/accounts`);
  };

  // const handleRefresh = async () => {
  //   if (detailsLoading || positionsLoading || isActionPending) return;
  //   await Promise.all([loadDetails(), loadPositions()]);
  // };

  const handleStake = async () => {
    if (!user) return handleLogin();
    if (!details) {
      toast.add({
        title: t.curate.errors.loadPoolFirst,
        type: 'error',
      });
      return;
    }
    if (!details.account) {
      toast.add({
        title: t.curate.errors.registerWallet,
        type: 'warning',
      });
      return;
    }

    let amountAtomic: bigint;
    try {
      amountAtomic = parseUnits(stakeAmount.trim(), decimals);
    } catch {
      toast.add({ title: t.curate.errors.invalidStakeAmount, type: 'error' });
      return;
    }
    if (
      amountAtomic <= 0n ||
      (stakeBounds && (amountAtomic < stakeBounds.min || amountAtomic > stakeBounds.max))
    ) {
      toast.add({
        title: stakeBounds
          ? interpolate(t.curate.errors.stakeAmountRange, {
              min: formatAtomic(stakeBounds.min.toString(), decimals),
              max: formatAtomic(stakeBounds.max.toString(), decimals),
            })
          : t.curate.errors.checkStakeAmount,
        type: 'error',
      });
      return;
    }

    try {
      const txHash = await stake({
        postId: details.post.id,
        details,
        amountAtomic: amountAtomic.toString(),
      });
      setSubmittedTxHash(txHash);
      setStakeAmount('');
      toast.add({
        title: t.curate.toast.stakeSubmitted,
        description: t.curate.toast.stakeSubmittedDescription,
        type: 'success',
      });
      await Promise.all([loadDetails(), refetchOnchain()]);
    } catch (error) {
      console.error(error);
      toast.add({
        title: error instanceof Error ? error.message : t.curate.errors.stakeFailed,
        type: 'error',
      });
    }
  };

  const ownPosition = onchainState?.position;
  const indexedPosition = details?.position?.indexed;
  const positionState = onchainState
    ? (ownPosition?.state ?? 'NONE')
    : indexedPosition?.status === 'ACTIVE'
      ? 'ACTIVE'
      : indexedPosition?.status === 'WITHDRAWING'
        ? 'WITHDRAWING'
        : 'NONE';
  const alreadyCurating = positionState === 'ACTIVE' || positionState === 'WITHDRAWING';
  const hasDisplayedPosition = onchainState
    ? alreadyCurating
    : Boolean(details?.position);
  const pendingRewardAtomic =
    ownPosition?.pendingRewardAtomic.toString() ??
    indexedPosition?.pendingRewardsAtomic ??
    '0';
  const hasPendingRewards = useMemo(() => {
    try {
      return BigInt(pendingRewardAtomic) > 0n;
    } catch {
      return false;
    }
  }, [pendingRewardAtomic]);
  const withdrawalAvailableAt =
    (ownPosition
      ? timestampSecondsToIso(ownPosition.withdrawalAvailableAtSeconds)
      : null) ??
    indexedPosition?.withdrawalAvailableAt ??
    null;
  const withdrawalAvailableAtMs = withdrawalAvailableAt
    ? new Date(withdrawalAvailableAt).getTime()
    : null;
  const withdrawalReady =
    positionState !== 'WITHDRAWING' ||
    (withdrawalAvailableAtMs != null &&
      Number.isFinite(withdrawalAvailableAtMs) &&
      withdrawalAvailableAtMs <= actionNow);
  const stakeDisabled =
    !details?.enabled ||
    !onchainState ||
    !onchainState.account ||
    !onchainState.position ||
    onchainLoading ||
    onchainState.limits.paused ||
    positionState !== 'NONE' ||
    isStakePending;

  useEffect(() => {
    if (!open || positionState !== 'WITHDRAWING') return;
    const interval = globalThis.setInterval(() => setActionNow(Date.now()), 1000);
    return () => globalThis.clearInterval(interval);
  }, [open, positionState]);

  const handlePositionAction = async (operation: CurationPositionOperation) => {
    if (!user) return handleLogin();
    if (!details?.account) {
      toast.add({
        title: t.curate.errors.registerWallet,
        type: 'warning',
      });
      return;
    }

    try {
      const submission = await executeAction({
        postId: details.post.id,
        details,
        operation,
      });
      setActionSubmission(submission);
      const action = submission.preparation.action;
      toast.add({
        title:
          action === 'CLAIM'
            ? t.curate.toast.claimSubmitted
            : action === 'REQUEST_EXIT'
              ? t.curate.toast.requestExitSubmitted
              : t.curate.toast.finalizeExitSubmitted,
        description: t.curate.toast.actionSubmittedDescription,
        type: 'success',
      });
      await Promise.all([loadDetails(), loadPositions(), refetchOnchain()]);
    } catch (error) {
      console.error(error);
      toast.add({
        title:
          error instanceof Error
            ? error.message
            : operation === 'claim'
              ? t.curate.errors.claimFailed
              : t.curate.errors.unstakeFailed,
        type: 'error',
      });
    }
  };

  const statusOptions = useMemo(() => {
    return POST_CURATE_POSITION_STATUS_OPTIONS.map((option) => ({
      label: t.curate.positionStatus[option.label],
      value: option.value,
    }));
  }, [t]);

  const orderOptions = useMemo(() => {
    return POST_CURATE_POSITION_ORDER_OPTIONS.map((option) => ({
      label: t.curate.positions[option.label],
      value: option.value,
    }));
  }, [t]);

  // ? Debug
  useEffect(() => {
    // console.log(details);
  }, [details]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(event) => event.stopPropagation()}
        className="flex h-[90dvh] max-h-[90dvh] max-w-160! flex-col gap-0 overflow-hidden bg-background p-0"
      >
        <DialogHeader className="shrink-0 border-b px-5 py-4 pr-12">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle>{t.curate.curate}</DialogTitle>
              <DialogDescription className="mt-1.5 line-clamp-1">
                {post?.title || post?.previewText || t.curate.fallbackTitle}
              </DialogDescription>
            </div>
            {/* <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t.curate.aria.refresh}
              disabled={detailsLoading || positionsLoading || isActionPending || !hasPool}
              onClick={handleRefresh}
            >
              <RefreshCw
                className={cn({
                  'animate-spin': detailsLoading || positionsLoading,
                })}
              />
            </Button> */}
          </div>
        </DialogHeader>

        <ScrollArea className="min-h-0 flex-1 overflow-hidden">
          <div className="space-y-5 px-5 py-5">
            {!post || !hasPool ? (
              <EmptyNotice message={t.curate.empty.noPool} />
            ) : (
              <>
                <section aria-label={t.curate.aria.progress} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">{t.curate.summary.title}</h3>
                    {poolStatus && (
                      <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium text-secondary-foreground">
                        {poolStatusLabels[poolStatus] || poolStatus}
                      </span>
                    )}
                  </div>

                  {detailsLoading && !details ? (
                    <div className="grid grid-cols-2 gap-2">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="h-20 rounded-lg" />
                      ))}
                    </div>
                  ) : detailsError ? (
                    <EmptyNotice message={detailsError} tone="danger" />
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <SummaryCard
                        // icon={<PiVault />}
                        label={t.curate.summary.totalStake}
                        value={`${formatAtomic(totalPrincipal, decimals)} tUSDC`}
                      />
                      <SummaryCard
                        // icon={<Users />}
                        label={t.curate.summary.activeCurators}
                        value={interpolate(t.curate.summary.activeCuratorsValue, {
                          count: Number(activeStakerCount).toLocaleString(lang),
                        })}
                      />
                      <SummaryCard
                        // icon={<Coins />}
                        label={t.curate.summary.accruedRewards}
                        value={`${formatAtomic(accruedRewards, decimals)} tUSDC`}
                      />
                      <SummaryCard
                        // icon={<WalletCards />}
                        label={t.curate.summary.latestStake}
                        value={formatDate(
                          details?.pool.lastStakedAt ?? post.curationPool?.lastStakedAt,
                          lang,
                        )}
                        compact
                      />
                    </div>
                  )}

                  {details && !details.enabled && (
                    <EmptyNotice
                      message={details.disabledReason || t.curate.errors.unavailable}
                      tone="danger"
                    />
                  )}
                  {onchainError && (
                    <EmptyNotice
                      message={t.curate.errors.onchainReadFailed}
                      tone="danger"
                    />
                  )}
                  {onchainState?.limits.paused && (
                    <EmptyNotice message={t.curate.summary.paused} tone="danger" />
                  )}

                  {hasDisplayedPosition && (
                    <div className="rounded-lg border bg-accent/25 p-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-medium text-muted-foreground">
                          {t.curate.position.title}
                        </p>
                        <span className="text-xs font-medium">
                          {positionState === 'ACTIVE'
                            ? positionStatusLabels.ACTIVE
                            : positionState === 'WITHDRAWING'
                              ? positionStatusLabels.WITHDRAWING
                              : details?.position?.indexed?.status
                                ? positionStatusLabels[details.position.indexed.status]
                                : t.curate.positionStatus.checking}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                        <span>
                          {t.curate.position.stake}{' '}
                          <b>
                            {formatAtomic(
                              ownPosition?.amountAtomic.toString() ??
                                details?.position?.indexed?.amountAtomic,
                              decimals,
                            )}{' '}
                            tUSDC
                          </b>
                        </span>
                        <span>
                          {t.curate.position.pendingRewards}{' '}
                          <b>
                            {formatAtomic(
                              ownPosition?.pendingRewardAtomic.toString() ??
                                details?.position?.indexed?.pendingRewardsAtomic,
                              decimals,
                            )}{' '}
                            tUSDC
                          </b>
                        </span>
                      </div>
                    </div>
                  )}
                </section>

                <Separator />

                <section
                  aria-label={
                    alreadyCurating ? t.curate.aria.manage : t.curate.aria.participate
                  }
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold">
                        {alreadyCurating
                          ? t.curate.management.title
                          : t.curate.management.participateTitle}
                      </h3>
                    </div>
                    {!user && (
                      <Button type="button" size="sm" onClick={handleLogin}>
                        {t.curate.management.login}
                      </Button>
                    )}
                  </div>

                  {user && details && !details.account ? (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-warning-border bg-warning/20 p-3">
                      <p className="text-xs leading-relaxed text-warning-foreground">
                        {t.curate.management.walletRequired}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleRegisterWallet}
                      >
                        {t.curate.management.registerWallet}
                      </Button>
                    </div>
                  ) : alreadyCurating ? (
                    <div className="space-y-3">
                      <div className="rounded-lg border bg-card p-3.5">
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {positionState === 'ACTIVE'
                            ? t.curate.management.activeDescription
                            : withdrawalReady
                              ? t.curate.management.withdrawalReadyDescription
                              : interpolate(
                                  t.curate.management.withdrawalWaitingDescription,
                                  {
                                    date: formatDate(withdrawalAvailableAt, lang),
                                  },
                                )}
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <div className="rounded-md bg-secondary/60 p-2.5">
                            <p className="text-[10px] text-muted-foreground">
                              {t.curate.management.principal}
                            </p>
                            <p className="mt-1 text-xs font-semibold">
                              {formatAtomic(
                                ownPosition?.amountAtomic.toString() ??
                                  indexedPosition?.amountAtomic,
                                decimals,
                              )}{' '}
                              tUSDC
                            </p>
                          </div>
                          <div className="rounded-md bg-secondary/60 p-2.5">
                            <p className="text-[10px] text-muted-foreground">
                              {t.curate.management.claimableRewards}
                            </p>
                            <p className="mt-1 text-xs font-semibold">
                              {formatAtomic(pendingRewardAtomic, decimals)} tUSDC
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          disabled={
                            !details?.enabled ||
                            !onchainState ||
                            !hasPendingRewards ||
                            isActionPending ||
                            Boolean(actionSubmission)
                          }
                          onClick={() => handlePositionAction('claim')}
                        >
                          {isActionPending && pendingOperation === 'claim' && (
                            <Loader className="animate-spin" />
                          )}
                          {isActionPending && pendingOperation === 'claim'
                            ? actionStepLabels[actionStep]
                            : hasPendingRewards
                              ? t.curate.management.claim
                              : t.curate.management.noClaimableRewards}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            !details?.enabled ||
                            !onchainState ||
                            isActionPending ||
                            Boolean(actionSubmission) ||
                            !withdrawalReady
                          }
                          onClick={() => handlePositionAction('unstake')}
                        >
                          {isActionPending && pendingOperation === 'unstake' && (
                            <Loader className="animate-spin" />
                          )}
                          {isActionPending && pendingOperation === 'unstake'
                            ? actionStepLabels[actionStep]
                            : positionState === 'ACTIVE'
                              ? t.curate.management.requestExit
                              : withdrawalReady
                                ? t.curate.management.finalizeExit
                                : t.curate.management.withdrawalPending}
                        </Button>
                      </div>

                      {positionState === 'WITHDRAWING' && withdrawalAvailableAt && (
                        <p className="text-[11px] text-muted-foreground">
                          {interpolate(t.curate.management.withdrawalAvailable, {
                            date: formatDate(withdrawalAvailableAt, lang),
                          })}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-end gap-2">
                      <label htmlFor="curation-stake-amount" className="min-w-0 flex-1">
                        <span className="mb-1.5 block text-xs text-muted-foreground">
                          {t.curate.management.stakeAmount}
                        </span>
                        <Input
                          id="curation-stake-amount"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0.0"
                          value={stakeAmount}
                          disabled={isStakePending || onchainLoading || alreadyCurating}
                          onChange={(event) =>
                            setStakeAmount(
                              event.target.value
                                .replace(/[^\d.]/g, '')
                                .replace(/(\..*)\./g, '$1'),
                            )
                          }
                          trailingIcon={<span className="text-xs">tUSDC</span>}
                        />
                      </label>
                      <Button
                        type="button"
                        className="min-w-28"
                        disabled={stakeDisabled}
                        onClick={handleStake}
                      >
                        {isStakePending && <Loader className="animate-spin" />}
                        {alreadyCurating
                          ? t.curate.management.participating
                          : stakeStepLabels[stakeStep] || t.curate.curate}
                      </Button>
                    </div>
                  )}

                  {!alreadyCurating && onchainState && (
                    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span>
                        {interpolate(t.curate.management.availableRange, {
                          min: formatAtomic(
                            onchainState.limits.minStakeAtomic.toString(),
                            decimals,
                          ),
                          max: formatAtomic(
                            onchainState.limits.maxStakePerPositionAtomic.toString(),
                            decimals,
                          ),
                        })}
                      </span>
                      {onchainState.account && (
                        <span>
                          {interpolate(t.curate.management.walletBalance, {
                            amount: formatAtomic(
                              onchainState.account.balanceAtomic.toString(),
                              decimals,
                            ),
                          })}
                        </span>
                      )}
                    </div>
                  )}

                  {submittedTxHash && (
                    <div className="rounded-lg border border-info-border bg-info/20 p-3 text-xs leading-relaxed text-info-foreground">
                      {t.curate.submission.stakeSubmitted}
                      <Link
                        to={`/blockchains/explorer/${Network.GIWA_SEPOLIA}/txs/${submittedTxHash}`}
                        className="ml-1 cursor-pointer font-mono font-medium hover:underline"
                      >
                        {truncateString(submittedTxHash, 24)}
                      </Link>
                    </div>
                  )}

                  {actionSubmission && (
                    <div
                      aria-live="polite"
                      className="rounded-lg border border-info-border bg-info/20 p-3 text-xs leading-relaxed text-info-foreground"
                    >
                      {interpolate(t.curate.submission.actionSubmitted, {
                        action:
                          actionSubmission.preparation.action === 'CLAIM'
                            ? t.curate.submission.claim
                            : actionSubmission.preparation.action === 'REQUEST_EXIT'
                              ? t.curate.submission.requestExit
                              : t.curate.submission.finalizeExit,
                      })}
                      <Link
                        to={`/blockchains/explorer/${Network.GIWA_SEPOLIA}/txs/${actionSubmission.txHash}`}
                        className="ml-1 cursor-pointer font-mono font-medium hover:underline"
                      >
                        {truncateString(actionSubmission.txHash, 18)}
                      </Link>
                    </div>
                  )}
                </section>

                <Separator />

                <section aria-label={t.curate.aria.positions} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{t.curate.positions.title}</h3>
                    <div className="flex gap-2">
                      <Select
                        items={statusOptions}
                        value={statusFilter}
                        onValueChange={(value) =>
                          value && setStatusFilter(value as PositionStatusFilter)
                        }
                      >
                        <SelectTrigger size="sm" className="min-w-30">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {POST_CURATE_POSITION_STATUS_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {t.curate.positionStatus[option.label]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select
                        items={orderOptions}
                        value={orderBy}
                        onValueChange={(value) =>
                          value && setOrderBy(value as CurationPositionOrder)
                        }
                      >
                        <SelectTrigger size="sm" className="min-w-30">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {POST_CURATE_POSITION_ORDER_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {t.curate.positions[option.label]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-lg border">
                    {positions.map((position, index) => (
                      <PositionItem
                        key={position.id}
                        position={position}
                        decimals={decimals}
                        withBorder={index > 0}
                        locale={lang}
                        pendingRewardsLabel={t.curate.positions.pendingRewards}
                        statusLabels={positionStatusLabels}
                      />
                    ))}
                    {positionsLoading && positions.length === 0 && (
                      <div className="space-y-1 p-3">
                        {Array.from({ length: 4 }).map((_, index) => (
                          <Skeleton key={index} className="h-14 w-full" />
                        ))}
                      </div>
                    )}
                    {!positionsLoading && positions.length === 0 && !positionsError && (
                      <p className="px-4 py-10 text-center text-xs text-muted-foreground">
                        {t.curate.empty.noPositions}
                      </p>
                    )}
                    {positionsError && (
                      <EmptyNotice message={positionsError} tone="danger" square />
                    )}
                  </div>

                  {positionsCursor && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      disabled={positionsLoading}
                      onClick={() =>
                        loadPositions({
                          append: true,
                          cursor: positionsCursor,
                        })
                      }
                    >
                      {positionsLoading && <Loader className="animate-spin" />}
                      {t.curate.positions.loadMore}
                    </Button>
                  )}
                </section>
              </>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  compact = false,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  compact?: boolean;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-1.5 text-muted-foreground [&_svg]:size-3.5">
        {icon}
        <span className="text-[11px]">{label}</span>
      </div>
      <p
        className={cn('mt-2 truncate text-sm font-semibold', {
          'text-xs font-medium': compact,
        })}
      >
        {value}
      </p>
    </div>
  );
}

function EmptyNotice({
  message,
  tone = 'default',
  square = false,
}: {
  message: string;
  tone?: 'default' | 'danger';
  square?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-lg bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground',
        tone === 'danger' &&
          'border border-danger-border bg-danger/20 text-danger-foreground',
        square && 'rounded-none border-x-0 border-b-0',
      )}
    >
      {tone === 'danger' && <CircleAlert className="mt-0.5 size-3.5 shrink-0" />}
      <span>{message}</span>
    </div>
  );
}

function PositionItem({
  position,
  decimals,
  withBorder,
  locale,
  pendingRewardsLabel,
  statusLabels,
}: {
  position: CurationPositionListItem;
  decimals: number;
  withBorder: boolean;
  locale: string;
  pendingRewardsLabel: string;
  statusLabels: Record<PostCurationPositionStatus, string>;
}) {
  const name = position.user?.displayName || truncateString(position.curatorAddress, 16);
  return (
    <article
      className={cn('flex items-center justify-between gap-3 px-3.5 py-3', {
        'border-t': withBorder,
      })}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-xs font-medium">{name}</p>
          <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] text-secondary-foreground">
            {statusLabels[position.status]}
          </span>
        </div>
        <p className="mt-1 truncate font-mono text-[10px] text-muted-foreground">
          #{position.sequence}
          <span className="mx-1.5">·</span>
          {position.user ? `@${position.user.handle}` : position.curatorAddress}
          <span className="mx-1.5">·</span>
          {formatDate(position.createdAt, locale)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-xs font-semibold">
          {formatAtomic(position.amountAtomic, decimals)} tUSDC
        </p>
        <p className="mt-1 text-[10px] text-muted-foreground">
          {interpolate(pendingRewardsLabel, {
            amount: formatAtomic(position.pendingRewardsAtomic, decimals),
          })}
        </p>
      </div>
    </article>
  );
}
