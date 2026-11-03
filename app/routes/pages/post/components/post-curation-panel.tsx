import { useCallback, useEffect, useMemo, useState } from 'react';
import { type Address, formatUnits, parseUnits } from 'viem';

import { Button } from '~/components/ui/primitives/button';
import { useCurationAction } from '~/hooks/use-web3/use-curation-action';
import { useCurationOnchainState } from '~/hooks/use-web3/use-curation-onchain-state';
import { useCurationStake } from '~/hooks/use-web3/use-curation-stake';
import { postCurationDetails } from '~/lib/api/curation/curation.api';
import type { PostCurationDetails } from '~/lib/api/curation/types/curation.types';
import { useUiLanguage } from '~/lib/i18n';

const COPY = {
  en: {
    title: 'Curate this post',
    loading: 'Loading curation',
    refresh: 'Refresh',
    wallet: 'Connect a verified GIWA wallet to stake or claim.',
    stakeToken: 'Stake token',
    choose: 'Choose a token',
    locked: 'Stake token locked by the first confirmed stake',
    race: 'The first confirmed stake chooses the token for this post. Another curator may finish first.',
    amount: 'Amount',
    stake: 'Stake',
    rewards: 'Curator rewards',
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
    stakeToken: '스테이크 토큰',
    choose: '토큰 선택',
    locked: '첫 번째 확정 스테이크로 토큰이 고정되었습니다',
    race: '첫 번째 확정 스테이크가 이 포스트의 토큰을 결정합니다. 다른 큐레이터가 먼저 확정할 수 있습니다.',
    amount: '수량',
    stake: '스테이크',
    rewards: '큐레이터 수익',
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
    stakeToken: 'ステークトークン',
    choose: 'トークンを選択',
    locked: '最初に確定したステークでトークンが固定されました',
    race: '最初に確定したステークがトークンを決めます。他のキュレーターが先に確定する場合があります。',
    amount: '数量',
    stake: 'ステーク',
    rewards: 'キュレーター報酬',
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

export function PostCurationPanel({ postId }: { postId: string }) {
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

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await postCurationDetails(postId);
    if (result.ok === false)
      setError(result.data?.error?.message ?? 'Curation is unavailable');
    else setDetails(result.data);
    setLoading(false);
  }, [postId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const lockedToken =
    details?.pool.tokenAddress ?? details?.contracts.tokenAddress ?? null;
  const selectedAddress = (lockedToken ?? selectedToken) || undefined;
  const onchain = useCurationOnchainState({
    details,
    enabled: !!details,
    stakeTokenAddress: selectedAddress as Address | undefined,
  });
  const chainLockedToken = onchain.state?.pool.stakeTokenAddress ?? lockedToken;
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
  const position = onchain.state?.position;
  const busy = stake.isPending || action.isPending;

  const onStake = async () => {
    if (!details || !effectiveToken || !details.account) return;
    try {
      const atomic = parseUnits(amount.trim(), decimals);
      if (
        atomic <= 0n ||
        atomic < (onchain.state?.limits.minStakeAtomic ?? 0n) ||
        atomic > (onchain.state?.limits.maxStakePerPositionAtomic ?? 0n)
      ) {
        throw new Error(copy.invalidAmount);
      }
      setMessage(null);
      await stake.stake({
        postId,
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
    if (!details) return;
    try {
      setMessage(null);
      await action.execute({ postId, details, operation, rewardTokenAddress });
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
      aria-label={copy.title}
      className="my-6 rounded-2xl border border-border-subtle bg-surface-raised p-4 text-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{copy.title}</h2>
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
      {error ? (
        <p role="alert" className="text-destructive mt-3">
          {error}
        </p>
      ) : null}
      {onchain.error ? (
        <p role="alert" className="text-destructive mt-3">
          {onchain.error.message}
        </p>
      ) : null}
      {details && !details.account ? (
        <p className="mt-3 text-muted-foreground">{copy.wallet}</p>
      ) : null}
      {details && details.account ? (
        <div className="mt-4 grid gap-5">
          {(details.stakeEnabled ?? details.enabled) && position?.state === 'NONE' ? (
            <div className="grid gap-2">
              <label htmlFor={`curation-stake-token-${postId}`}>{copy.stakeToken}</label>
              <select
                id={`curation-stake-token-${postId}`}
                className="rounded-lg border border-border-subtle bg-surface px-3 py-2"
                value={effectiveToken ?? ''}
                disabled={!!chainLockedToken || busy}
                onChange={(event) => setSelectedToken(event.target.value as Address | '')}
              >
                {!chainLockedToken && <option value="">{copy.choose}</option>}
                {assets.map((asset) => (
                  <option key={asset.address} value={asset.address}>
                    {asset.symbol}
                  </option>
                ))}
                {isV3 && chainLockedToken && !chosenAsset && (
                  <option value={chainLockedToken}>{symbol}</option>
                )}
                {!isV3 && lockedToken && <option value={lockedToken}>tUSDC</option>}
              </select>
              <p className="text-xs text-muted-foreground">
                {chainLockedToken ? copy.locked : copy.race}
              </p>
              {effectiveToken && (
                <>
                  <label htmlFor={`curation-stake-amount-${postId}`}>
                    {copy.amount} ({symbol})
                  </label>
                  <input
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
              {(position.state === 'ACTIVE' || position.state === 'WITHDRAWING') && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => void onAction('unstake')}
                >
                  {position.state === 'ACTIVE' ? copy.unstake : copy.finalize}
                </Button>
              )}
            </div>
          )}
          <div className="grid gap-2 border-t border-border-subtle pt-4">
            <h3 className="font-medium">{copy.rewards}</h3>
            {rewardRows.filter((row) => row.pendingAtomic > 0n).length === 0 && (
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
