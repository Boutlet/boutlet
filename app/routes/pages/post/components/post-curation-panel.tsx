import { useCallback, useEffect, useMemo, useState } from 'react';
import { type Address, formatUnits, zeroAddress } from 'viem';

import { curationCopy } from '~/components/domain/post/curation/curation-copy';
import { CurationIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import {
  Select,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import { useCurationAction } from '~/hooks/use-web3/use-curation-action';
import { useCurationOnchainState } from '~/hooks/use-web3/use-curation-onchain-state';
import { useCurationStake } from '~/hooks/use-web3/use-curation-stake';
import { useCurationSubmission } from '~/hooks/use-web3/use-curation-submission';
import { curationDetails } from '~/lib/api/curation/curation.api';
import { curationStorageId, type CurationTarget } from '~/lib/api/curation/target';
import type { PostCurationDetails } from '~/lib/api/curation/types/curation.types';
import { isCurrentCurationRevenuePolicy } from '~/lib/curation-revenue-policy';
import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';
import { curationWeightShare, publicCurationRewardRows } from '~/lib/web3/curation';
import { parseSupportAmount } from '~/lib/web3/support-curation';

function activeDuration(seconds: bigint, days: string, hours: string, minutes: string) {
  const dayCount = seconds / 86_400n;
  const hourCount = (seconds % 86_400n) / 3_600n;
  const minuteCount = (seconds % 3_600n) / 60n;
  if (dayCount > 0n) return `${dayCount}${days} ${hourCount}${hours}`;
  if (hourCount > 0n) return `${hourCount}${hours} ${minuteCount}${minutes}`;
  return `${minuteCount || 1n}${minutes}`;
}

const COPY = {
  en: {
    title: 'Curate this post',
    loading: 'Loading curation',
    refresh: 'Refresh',
    wallet: 'Connect a verified GIWA wallet to stake or claim.',
    policy: 'Each purchase: 90% creator, 7% curator rewards, 3% platform.',
    reservePolicy:
      'When no curator is active, the 7% stays in reserve. It releases over seven days of active staking.',
    poolRewards: 'Public curator reward pools',
    loadingPools: 'Loading live reward pools',
    serverPreview: 'Server chain preview · last checked',
    indexedSnapshot: 'Last indexed snapshot · may be delayed',
    personalUnavailable: 'Connect to the chain to check your claimable amount.',
    emptyPools: 'No reward assets configured.',
    unavailablePools: 'Reward pool balances are unavailable right now.',
    queuedReserve: 'Queued reserve',
    streamRemaining: 'Release remaining',
    activeTimeRemaining: 'Active release time left',
    status: {
      ACTIVE: 'Releasing',
      PAUSED: 'Paused · no active stake',
      WAITING_FOR_STAKE: 'Waiting for first active stake',
      QUEUED: 'Queued for release',
      EMPTY: 'No reserve to release',
    },
    days: 'd',
    hours: 'h',
    minutes: 'm',
    weightShare: 'Your current weight share',
    stakeToken: 'Stake token',
    choose: 'Choose a token',
    locked: 'Stake token locked by the first confirmed stake',
    race: 'The first confirmed stake chooses the token for this pool. Another curator may finish first.',
    amount: 'Amount',
    stake: 'Stake',
    rewards: 'Your claimable rewards',
    noRewards: 'No rewards to claim yet.',
    claim: 'Claim',
    unstake: 'Request exit',
    finalize: 'Withdraw principal',
    principal: 'Principal',
    pending: 'Pending',
    submitted: 'Transaction submitted. Refresh after it confirms.',
    invalidAmount: 'Enter an amount within the allowed range.',
  },
  ko: {
    title: '이 포스트 큐레이션',
    loading: '큐레이션 정보를 불러오는 중',
    refresh: '새로고침',
    wallet: '스테이크와 수익 청구를 하려면 검증된 GIWA 지갑을 연결하세요.',
    policy: '구매 금액: 크리에이터 90%, 큐레이터 수익 7%, 플랫폼 3%.',
    reservePolicy:
      '활성 큐레이터가 없으면 7%는 준비금으로 쌓이고, 스테이크가 활성화된 시간으로 7일에 걸쳐 배분됩니다.',
    poolRewards: '공개 큐레이터 수익 풀',
    loadingPools: '실시간 수익 풀을 불러오는 중',
    serverPreview: '서버 온체인 조회 · 마지막 확인 기준',
    indexedSnapshot: '마지막 인덱싱 기준 · 지연될 수 있음',
    personalUnavailable: '청구 가능액은 온체인 연결 후 확인할 수 있습니다.',
    emptyPools: '설정된 수익 자산이 없습니다.',
    unavailablePools: '현재 수익 풀 잔액을 확인할 수 없습니다.',
    queuedReserve: '대기 중인 준비금',
    streamRemaining: '남은 배분액',
    activeTimeRemaining: '남은 활성 배분 시간',
    status: {
      ACTIVE: '배분 중',
      PAUSED: '일시 중지 · 활성 스테이크 없음',
      WAITING_FOR_STAKE: '첫 활성 스테이크 대기',
      QUEUED: '배분 대기',
      EMPTY: '배분할 준비금 없음',
    },
    days: '일',
    hours: '시간',
    minutes: '분',
    weightShare: '현재 내 가중치 비중',
    stakeToken: '스테이크 토큰',
    choose: '토큰 선택',
    locked: '첫 번째 확정 스테이크로 토큰이 고정되었습니다',
    race: '첫 번째 확정 스테이크가 이 풀의 토큰을 결정합니다. 다른 큐레이터가 먼저 확정할 수 있습니다.',
    amount: '수량',
    stake: '스테이크',
    rewards: '내 청구 가능 수익',
    noRewards: '청구할 수익이 아직 없습니다.',
    claim: '청구',
    unstake: '종료 요청',
    finalize: '원금 인출',
    principal: '원금',
    pending: '청구 가능',
    submitted: '거래를 제출했습니다. 확정 후 새로고침하세요.',
    invalidAmount: '허용 범위 내 수량을 입력하세요.',
  },
  ja: {
    title: 'この投稿をキュレーション',
    loading: 'キュレーションを読み込み中',
    refresh: '更新',
    wallet: 'ステークと報酬請求には認証済みのGIWAウォレットが必要です。',
    policy:
      '購入額の90%がクリエイター、7%がキュレーター報酬、3%がプラットフォームに分配されます。',
    reservePolicy:
      '有効なステークがない間の7%は積み立てられ、ステークが有効な時間で7日かけて分配されます。',
    poolRewards: '公開キュレーター報酬プール',
    loadingPools: '報酬プールを読み込み中',
    serverPreview: 'サーバーのオンチェーン照会 · 最終確認時点',
    indexedSnapshot: '最終インデックス時点 · 遅延の可能性あり',
    personalUnavailable: '請求可能額はチェーン接続後に確認できます。',
    emptyPools: '報酬資産が設定されていません。',
    unavailablePools: '現在、報酬プールの残高を確認できません。',
    queuedReserve: '待機中の準備金',
    streamRemaining: '残りの分配額',
    activeTimeRemaining: '残りの有効分配時間',
    status: {
      ACTIVE: '分配中',
      PAUSED: '一時停止 · 有効なステークなし',
      WAITING_FOR_STAKE: '最初の有効なステークを待機中',
      QUEUED: '分配待ち',
      EMPTY: '分配する準備金なし',
    },
    days: '日',
    hours: '時間',
    minutes: '分',
    weightShare: '現在のウェイト比率',
    stakeToken: 'ステークトークン',
    choose: 'トークンを選択',
    locked: '最初に確定したステークでトークンが固定されました',
    race: '最初に確定したステークがトークンを決めます。他のキュレーターが先に確定する場合があります。',
    amount: '数量',
    stake: 'ステーク',
    rewards: '請求可能な報酬',
    noRewards: '請求できる報酬はまだありません。',
    claim: '請求',
    unstake: '終了を申請',
    finalize: '元本を引き出す',
    principal: '元本',
    pending: '請求可能',
    submitted: '取引を送信しました。確定後に更新してください。',
    invalidAmount: '許可された範囲内の数量を入力してください。',
  },
} as const;

export function RevenueCurationPanel({
  target,
  accountId,
  entryEnabled = true,
  onBusyChange,
}: {
  target: CurationTarget;
  accountId?: string;
  entryEnabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const postId = curationStorageId(target);
  const language = useUiLanguage();
  const copy = COPY[language === 'ko' || language === 'ja' ? language : 'en'];
  const [details, setDetails] = useState<PostCurationDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedToken, setSelectedToken] = useState<Address | ''>('');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const stake = useCurationStake();
  const action = useCurationAction();
  useEffect(() => {
    onBusyChange?.(stake.isPending || action.isPending);
    return () => onBusyChange?.(false);
  }, [onBusyChange, stake.isPending, action.isPending]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await curationDetails(target, { accountId });
    if (result.ok === false)
      setError(result.data?.error?.message ?? 'Curation is unavailable');
    else setDetails(result.data);
    setLoading(false);
  }, [target, accountId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const lockedToken =
    [details?.pool.tokenAddress, details?.contracts.tokenAddress].find(
      (address) => address && address.toLowerCase() !== zeroAddress,
    ) ?? null;
  const selectedAddress = (lockedToken ?? selectedToken) || undefined;
  const onchain = useCurationOnchainState({
    details,
    enabled: !!details,
    stakeTokenAddress: selectedAddress as Address | undefined,
  });
  const chainLockedToken = onchain.state
    ? onchain.state.pool.stakeTokenAddress
    : lockedToken;
  useEffect(() => {
    if (
      chainLockedToken &&
      chainLockedToken.toLowerCase() !== selectedToken.toLowerCase()
    ) {
      setSelectedToken(chainLockedToken);
    }
  }, [chainLockedToken, selectedToken]);
  const effectiveToken = (chainLockedToken ?? selectedToken) || undefined;
  const assets = details?.stakeAssets ?? [];
  const chosenAsset = assets.find(
    (asset) => asset.address.toLowerCase() === effectiveToken?.toLowerCase(),
  );
  const historicalAsset = details?.rewardAssets?.find(
    (asset) => asset.address.toLowerCase() === effectiveToken?.toLowerCase(),
  );
  const decimals =
    chosenAsset?.decimals ??
    historicalAsset?.decimals ??
    details?.pool.tokenDecimals ??
    6;
  const symbol = chosenAsset?.symbol ?? historicalAsset?.symbol ?? 'tUSDC';
  const isV3 = (details?.pool.contractVersion ?? 2) >= 3;
  const policyAvailable =
    isV3 &&
    (onchain.state !== null || isCurrentCurationRevenuePolicy(details?.revenuePolicy)) &&
    !onchain.error?.message.includes('Unsupported on-chain curation revenue policy');
  const rewardRows = useMemo(() => {
    const metadata = details?.rewardAssets ?? [];
    return (onchain.state?.position?.rewards ?? []).map((reward) => {
      const asset = metadata.find(
        (item) => item.address.toLowerCase() === reward.tokenAddress.toLowerCase(),
      );
      return {
        ...reward,
        symbol: asset?.symbol ?? (isV3 ? 'Token' : 'tUSDC'),
        decimals: asset?.decimals ?? (isV3 ? 18 : decimals),
      };
    });
  }, [onchain.state, details?.rewardAssets, isV3, decimals]);
  const publicRewardRows = useMemo(() => {
    return details ? publicCurationRewardRows(details, onchain.state) : [];
  }, [details, onchain.state]);
  const position = onchain.state?.position;
  const weightShare =
    position?.state === 'ACTIVE'
      ? curationWeightShare(
          position.weightAtomic,
          onchain.state?.pool.totalWeightAtomic ?? 0n,
        )
      : null;
  const confirmed = useCallback(
    (succeeded: boolean) => {
      setMessage(succeeded ? null : curationCopy(language).error);
      void reload();
      void onchain.refetch();
    },
    [reload, onchain.refetch, language],
  );
  const pendingSubmission = useCurationSubmission(
    target,
    details?.account?.id,
    confirmed,
  );
  const busy = stake.isPending || action.isPending || !!pendingSubmission;

  const onStake = async () => {
    if (!details || !effectiveToken || !details.account) return;
    try {
      const atomic = BigInt(parseSupportAmount(amount, decimals));
      if (
        atomic <= 0n ||
        atomic < (onchain.state?.limits.minStakeAtomic ?? 0n) ||
        atomic > (onchain.state?.limits.maxStakePerPositionAtomic ?? 0n)
      ) {
        throw new Error(copy.invalidAmount);
      }
      setMessage(null);
      await stake.stake({
        target,
        details,
        amountAtomic: atomic.toString(),
        stakeTokenAddress: effectiveToken as Address,
      });
      setMessage(copy.submitted);
      void reload();
      void onchain.refetch();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : copy.invalidAmount);
      void reload();
      void onchain.refetch();
    }
  };

  const onAction = async (
    operation: 'claim' | 'unstake',
    rewardTokenAddress?: Address,
  ) => {
    if (!details || !details.account || !onchain.state) return;
    try {
      setMessage(null);
      await action.execute({ target, details, operation, rewardTokenAddress });
      setMessage(copy.submitted);
      void reload();
      void onchain.refetch();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Transaction failed');
      void reload();
      void onchain.refetch();
    }
  };

  return (
    <section
      aria-label={curationCopy(language).revenue}
      className="my-6 rounded-2xl border border-border-subtle bg-surface-raised p-4 text-sm [overflow-wrap:anywhere]"
    >
      {pendingSubmission && (
        <p
          role="status"
          className="mb-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground"
        >
          {curationCopy(language).pending}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{curationCopy(language).revenue}</h2>
        <Button
          size="sm"
          appearance="ghost"
          onClick={() => {
            void reload();
            void onchain.refetch();
          }}
        >
          {copy.refresh}
        </Button>
      </div>
      {loading && !details ? (
        <p className="mt-3 text-muted-foreground">{copy.loading}</p>
      ) : null}
      {(!entryEnabled || details?.recoveryOnly) && (
        <p className="mt-3 text-sm text-muted-foreground">
          {curationCopy(language).recovery}
        </p>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-danger-text">
          {error}
        </p>
      ) : null}
      {onchain.error ? (
        <p role="alert" className="mt-3 text-danger-text">
          {onchain.error.message}
        </p>
      ) : null}
      {details && policyAvailable && (
        <div className="mt-4 grid gap-3 border-t border-border-subtle pt-4">
          <h3 className="font-medium">{copy.poolRewards}</h3>
          <p className="text-muted-foreground">
            {typeof target === 'string'
              ? copy.policy
              : serviceCopy(language).revenuePolicy}
          </p>
          <p className="text-xs text-muted-foreground">{copy.reservePolicy}</p>
          {publicRewardRows.length === 0 && (
            <p className="text-muted-foreground">
              {onchain.error ? copy.unavailablePools : copy.emptyPools}
            </p>
          )}
          {publicRewardRows.map((row) => (
            <div
              key={row.tokenAddress}
              className="rounded-lg border border-border-subtle bg-surface p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{row.symbol}</strong>
                <span className="text-xs text-muted-foreground">
                  {copy.status[row.status]}
                </span>
              </div>
              {row.source !== 'LIVE_CHAIN' && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {row.source === 'CHAIN_PREVIEW'
                    ? copy.serverPreview
                    : copy.indexedSnapshot}
                </p>
              )}
              <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-muted-foreground">{copy.queuedReserve}</dt>
                  <dd>
                    {formatUnits(row.queuedReserveAtomic, row.decimals)} {row.symbol}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{copy.streamRemaining}</dt>
                  <dd>
                    {formatUnits(row.streamRemainingAtomic, row.decimals)} {row.symbol}
                  </dd>
                </div>
              </dl>
              {row.streamRemainingAtomic > 0n && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {copy.activeTimeRemaining}:{' '}
                  {activeDuration(
                    row.remainingActiveSeconds,
                    copy.days,
                    copy.hours,
                    copy.minutes,
                  )}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      {details &&
        policyAvailable &&
        onchain.isLoading &&
        !onchain.state &&
        publicRewardRows.length === 0 &&
        !onchain.error && (
          <p className="mt-3 text-muted-foreground">{copy.loadingPools}</p>
        )}
      {details && !details.account ? (
        <p className="mt-3 text-muted-foreground">{copy.wallet}</p>
      ) : null}
      {details && details.account ? (
        <div className="mt-4 grid gap-5">
          {entryEnabled &&
          (details.stakeEnabled ?? details.enabled) &&
          position?.state === 'NONE' ? (
            <div className="grid gap-2">
              <label htmlFor={`curation-stake-token-${postId}`}>{copy.stakeToken}</label>
              <Select
                value={effectiveToken ?? ''}
                disabled={!!chainLockedToken || busy}
                onValueChange={(value) => setSelectedToken((value ?? '') as Address | '')}
                items={[
                  ...assets.map((asset) => ({
                    value: asset.address,
                    label: asset.symbol,
                  })),
                  ...(chainLockedToken && !chosenAsset
                    ? [{ value: chainLockedToken, label: symbol }]
                    : []),
                ]}
              >
                <SelectTrigger id={`curation-stake-token-${postId}`} className="w-full">
                  <SelectValue placeholder={copy.choose} />
                </SelectTrigger>
                <SelectPortal>
                  <SelectPositioner alignItemWithTrigger={false}>
                    <SelectPopup>
                      <SelectList>
                        {assets.map((asset) => (
                          <SelectItem key={asset.address} value={asset.address}>
                            <SelectItemText>{asset.symbol}</SelectItemText>
                            <SelectItemIndicator />
                          </SelectItem>
                        ))}
                        {chainLockedToken && !chosenAsset && (
                          <SelectItem value={chainLockedToken}>
                            <SelectItemText>{symbol}</SelectItemText>
                            <SelectItemIndicator />
                          </SelectItem>
                        )}
                      </SelectList>
                    </SelectPopup>
                  </SelectPositioner>
                </SelectPortal>
              </Select>
              <p className="text-xs text-muted-foreground">
                {chainLockedToken ? copy.locked : copy.race}
              </p>
              {effectiveToken && (
                <>
                  <label htmlFor={`curation-stake-amount-${postId}`}>
                    {copy.amount} ({symbol})
                  </label>
                  <Input
                    id={`curation-stake-amount-${postId}`}
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-2"
                    placeholder={
                      onchain.state
                        ? `${formatUnits(onchain.state.limits.minStakeAtomic, decimals)}–${formatUnits(onchain.state.limits.maxStakePerPositionAtomic, decimals)}`
                        : ''
                    }
                  />
                  <Button
                    disabled={busy || !amount || !onchain.state?.limits.stakeTokenEnabled}
                    onClick={() => void onStake()}
                  >
                    <CurationIcon variant="revenue" />
                    {copy.stake}
                  </Button>
                </>
              )}
            </div>
          ) : null}
          {position && position.state !== 'NONE' && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
              <span>
                {copy.principal}: {formatUnits(position.amountAtomic, decimals)} {symbol}
              </span>
              {position.state === 'WITHDRAWING' &&
                position.withdrawalAvailableAtSeconds > 0n && (
                  <p className="text-xs text-muted-foreground">
                    {curationCopy(language).readyAt}:{' '}
                    {new Date(
                      Number(position.withdrawalAvailableAtSeconds) * 1000,
                    ).toLocaleString(language)}
                  </p>
                )}
              {(position.state === 'ACTIVE' || position.state === 'WITHDRAWING') && (
                <Button
                  size="sm"
                  disabled={
                    busy ||
                    (position.state === 'WITHDRAWING' &&
                      position.withdrawalAvailableAtSeconds >
                        (onchain.state?.blockTimestampSeconds ?? 0n))
                  }
                  onClick={() => void onAction('unstake')}
                >
                  {position.state === 'ACTIVE' ? copy.unstake : copy.finalize}
                </Button>
              )}
            </div>
          )}
          <div className="grid gap-2 border-t border-border-subtle pt-4">
            <h3 className="font-medium">{copy.rewards}</h3>
            {!onchain.state && (
              <p className="text-muted-foreground">{copy.personalUnavailable}</p>
            )}
            {weightShare && (
              <p className="text-xs text-muted-foreground">
                {copy.weightShare}: {weightShare}
              </p>
            )}
            {onchain.state &&
              rewardRows.filter((row) => row.pendingAtomic > 0n).length === 0 && (
                <p className="text-muted-foreground">{copy.noRewards}</p>
              )}
            {rewardRows
              .filter((row) => row.pendingAtomic > 0n)
              .map((row) => (
                <div
                  key={row.tokenAddress}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <span>
                    {copy.pending}: {formatUnits(row.pendingAtomic, row.decimals)}{' '}
                    {row.symbol}
                  </span>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void onAction('claim', isV3 ? row.tokenAddress : undefined)
                    }
                  >
                    {copy.claim}
                  </Button>
                </div>
              ))}
          </div>
          {message ? (
            <p role="status" className="text-muted-foreground">
              {message}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
