import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { type Address, formatUnits } from 'viem';

import { curationCopy } from '~/components/domain/post/curation/curation-copy';
import { CurationIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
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
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useSupportCuration } from '~/hooks/use-web3/use-support-curation';
import {
  type CurationOverview,
  getCurationOverview,
  type SupportContext,
  type SupportPosition,
} from '~/lib/api/curation/unified-curation.api';
import { useUiLanguage } from '~/lib/i18n';
import { parseSupportAmount } from '~/lib/web3/support-curation';
import { terminalSupportOperation } from '~/lib/web3/support-curation-submission';

import { RevenueCurationPanel } from '../components/post-curation-panel';

export const handle = { ...pageSeoRouteHandle, sidePanel: 'none' };
const short = (address: string) => `${address.slice(0, 8)}…${address.slice(-6)}`;
function tokens(amount: string, decimals: number) {
  try {
    return formatUnits(BigInt(amount), decimals);
  } catch {
    return '—';
  }
}
function txUrl(chainId: number, hash: string) {
  const base =
    chainId === 91342
      ? 'https://sepolia-explorer.giwa.io'
      : chainId === 8453
        ? 'https://basescan.org'
        : chainId === 1
          ? 'https://etherscan.io'
          : null;
  return base ? `${base}/tx/${hash}` : null;
}
export default function PostCurationPage() {
  const { postId = '' } = useParams();
  const [params] = useSearchParams();
  const requestedWallet = params.get('wallet')?.toLowerCase();
  const root = useRootLoaderData();
  const language = useUiLanguage();
  const copy = curationCopy(language);
  const [overview, setOverview] = useState<CurationOverview | null>(null);
  const [error, setError] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);
  const [revenueBusy, setRevenueBusy] = useState(false);
  const request = useRef(0);
  const userId = root?.user?.id;
  const reload = useCallback(async () => {
    const id = ++request.current;
    const result = await getCurationOverview(postId);
    if (id !== request.current) return;
    if (result.ok) {
      setOverview(result.data);
      setError(false);
    } else setError(true);
  }, [postId]);
  // Overview is session-scoped, so a different signed-in user must reset and refetch.
  useEffect(() => {
    setOverview(null);
    setAccountId('');
    void reload();
    const generation = request;
    return () => {
      generation.current += 1;
    };
  }, [reload, userId]);
  useEffect(() => {
    if (!overview?.support.accounts.some((account) => account.id === accountId))
      setAccountId(
        overview?.support.accounts.find(
          (item) => item.address.toLowerCase() === requestedWallet,
        )?.id ??
          overview?.support.accounts[0]?.id ??
          '',
      );
  }, [overview, accountId, requestedWallet]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reload();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [reload]);
  const account = overview?.support.accounts.find((item) => item.id === accountId);
  const walletPath = root?.user?.handle ? `/${root.user.handle}/accounts` : '/settings';
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 [overflow-wrap:anywhere] sm:px-6 sm:py-8">
      <PageSeo
        title={`${copy.title} · Boutlet`}
        description={copy.supportHint}
        locale={language}
        robots="noindex,follow"
      />
      <Link
        to={`/posts/${encodeURIComponent(postId)}`}
        className="text-sm text-muted-foreground hover:underline"
      >
        ← {copy.back}
      </Link>
      <div className="mt-7 flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-2xl font-bold">
            <CurationIcon className="text-brand-text" />
            {copy.title}
          </h1>
          {overview?.post.title && (
            <p className="mt-3 line-clamp-2 text-muted-foreground">
              {overview.post.title}
            </p>
          )}
        </div>
        <Button size="sm" appearance="ghost" onClick={() => void reload()}>
          {copy.refresh}
        </Button>
      </div>
      {!overview && (
        <p role="status" className="py-10 text-muted-foreground">
          {error ? copy.unavailable : copy.loading}
        </p>
      )}
      {overview && (
        <>
          <section className="mt-7 rounded-2xl border border-border-subtle bg-surface-raised p-5 sm:p-6">
            <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              {[
                { label: copy.participant, value: overview.summary.participantCount },
                { label: copy.score, value: (overview.summary.scoreBP / 100).toFixed(2) },
                { label: copy.support, value: overview.summary.supportParticipantCount },
                { label: copy.revenue, value: overview.summary.revenueParticipantCount },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-sm text-muted-foreground">{item.label}</dt>
                  <dd className="mt-2 text-2xl font-semibold tabular-nums">
                    {typeof item.value === 'number'
                      ? item.value.toLocaleString(language)
                      : item.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
              {overview.summary.environment === 'TESTNET' && (
                <span className="mr-2 font-medium">{copy.testnet} ·</span>
              )}
              {copy.deduplicated}
            </p>
          </section>
          {overview.summary.assets?.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {overview.summary.assets.map((asset) => (
                <div
                  key={`${asset.rail}:${asset.chainId}:${asset.vaultAddress}:${asset.tokenAddress}`}
                  className="rounded-xl border border-border-subtle p-4 text-sm"
                >
                  <p className="text-muted-foreground">
                    {asset.rail === 'SUPPORT' ? copy.support : copy.revenue} ·{' '}
                    {asset.tokenSymbol} ·{' '}
                    {asset.chainId === 91342 ? 'GIWA Sepolia' : asset.chainId}
                  </p>
                  <p className="mt-2 font-semibold">
                    {copy.active}{' '}
                    {tokens(asset.activePrincipalAtomic, asset.tokenDecimals)}{' '}
                    {asset.tokenSymbol}
                  </p>
                  {BigInt(asset.exitPendingAtomic) > 0n && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {copy.pendingExit}{' '}
                      {tokens(asset.exitPendingAtomic, asset.tokenDecimals)}{' '}
                      {asset.tokenSymbol}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
          <nav className="my-6 flex flex-wrap gap-2">
            <Button
              appearance="outline"
              render={<a href="#support" aria-label={copy.support} />}
            >
              <CurationIcon />
              {copy.support}
            </Button>
            <Button
              appearance="outline"
              render={<a href="#revenue" aria-label={copy.revenue} />}
            >
              <CurationIcon variant="revenue" />
              {copy.revenue}
            </Button>
          </nav>
          {overview.support.accounts.length > 0 ? (
            <div className="mb-6 max-w-lg">
              <label
                className="mb-2 block text-sm text-muted-foreground"
                id="curation-wallet-label"
              >
                {copy.wallet}
              </label>
              <Select
                value={accountId || null}
                disabled={supportBusy || revenueBusy}
                onValueChange={(value) => {
                  if (value) setAccountId(value);
                }}
                items={overview.support.accounts.map((wallet) => ({
                  value: wallet.id,
                  label: short(wallet.address),
                }))}
              >
                <SelectTrigger aria-labelledby="curation-wallet-label" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectPortal>
                  <SelectPositioner alignItemWithTrigger={false}>
                    <SelectPopup>
                      <SelectList>
                        {overview.support.accounts.map((wallet) => (
                          <SelectItem key={wallet.id} value={wallet.id}>
                            <SelectItemText>{short(wallet.address)}</SelectItemText>
                            <SelectItemIndicator />
                          </SelectItem>
                        ))}
                      </SelectList>
                    </SelectPopup>
                  </SelectPositioner>
                </SelectPortal>
              </Select>
            </div>
          ) : (
            <p className="mb-6 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
              {copy.walletRequired}{' '}
              <Link to={walletPath} className="text-brand-text hover:underline">
                {copy.register} →
              </Link>
            </p>
          )}
          <SupportSection
            key={`${postId}:${accountId}`}
            postId={postId}
            overview={overview}
            account={account}
            reload={reload}
            language={language}
            onBusyChange={setSupportBusy}
          />
          <section id="revenue" className="mt-8 scroll-mt-20">
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <CurationIcon variant="revenue" className="text-brand-text" />
              {copy.revenue}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {copy.revenueHint} {copy.revenuePolicy}
            </p>
            {overview.revenue.available || overview.revenue.hasPositions ? (
              <RevenueCurationPanel
                key={accountId}
                target={postId}
                accountId={accountId || undefined}
                onBusyChange={setRevenueBusy}
              />
            ) : (
              <p className="mt-4 rounded-xl border border-border-subtle p-4 text-sm text-muted-foreground">
                {copy.recovery}
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
function SupportSection({
  postId,
  overview,
  account,
  reload,
  language,
  onBusyChange,
}: {
  postId: string;
  overview: CurationOverview;
  account?: { id: string; address: Address };
  reload: () => Promise<void>;
  language: string;
  onBusyChange: (busy: boolean) => void;
}) {
  const copy = curationCopy(language);
  const data = overview.support;
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const transaction = useSupportCuration(postId, account?.id ?? '');
  const { complete, pending, retryReport } = transaction;
  const signing = ['preparing', 'approving', 'sending'].includes(transaction.step);
  useEffect(() => {
    onBusyChange(signing);
    return () => onBusyChange(false);
  }, [onBusyChange, signing]);
  const retry = useCallback(async () => {
    try {
      await retryReport();
    } catch {
      setError(copy.pending);
    }
    // A replaced hash can disappear from RPC. Still fetch Worker-confirmed state
    // even when reporting that obsolete hash fails after a reload.
    await reload().catch(() => setError(copy.pending));
  }, [retryReport, reload, copy.pending]);
  useEffect(() => {
    if (!pending) return;
    const operation = terminalSupportOperation(pending, data.operations ?? []);
    if (operation) {
      if (operation.status !== 'CONFIRMED') setError(copy.error);
      complete();
    }
  }, [data.operations, pending, complete, copy.error]);
  useEffect(() => {
    if (!pending) return;
    void retry();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void retry();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [pending, retry]);
  async function execute(
    context: SupportContext,
    action: Parameters<typeof transaction.execute>[0]['action'],
    value?: string,
  ) {
    if (!account) return;
    try {
      setError(null);
      const atomic =
        value === undefined
          ? undefined
          : parseSupportAmount(value, context.asset.decimals);
      if (action === 'STAKE' && BigInt(atomic!) < BigInt(data.minStakeAtomic ?? '0'))
        throw new Error('INVALID_AMOUNT');
      await transaction.execute({
        ...context,
        action,
        address: account.address,
        amountAtomic: atomic,
      });
      await reload();
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message === 'INVALID_AMOUNT'
          ? copy.invalidAmount
          : transaction.pending
            ? copy.pending
            : copy.error,
      );
    }
  }
  const positions = data.positions.filter(
    (position) => position.accountId === account?.id,
  );
  return (
    <section
      id="support"
      className="scroll-mt-20 rounded-2xl border border-border-subtle p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <CurationIcon className="text-brand-text" />
        {copy.support}
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {copy.supportHint}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {copy.supportPolicy}
      </p>
      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">{copy.network} · </span>
          {data.network.name}
        </div>
        <div>
          <span className="text-muted-foreground">{copy.delay} · </span>
          {data.exitDelaySeconds / 3600} {copy.hours}
        </div>
      </div>
      {data.enabled &&
      data.capabilities.canStake &&
      account &&
      data.vaultAddress &&
      data.asset &&
      data.minStakeAtomic ? (
        <form
          className="mt-5 rounded-xl bg-muted p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void execute(
              {
                chainId: data.network.chainId,
                vaultAddress: data.vaultAddress!,
                postKey: data.postKey,
                asset: data.asset!,
              },
              'STAKE',
              amount,
            );
          }}
        >
          <label
            htmlFor="support-stake-amount"
            className="mb-2 block text-sm font-medium"
          >
            {copy.amount} · {data.asset.symbol}
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              id="support-stake-amount"
              inputMode="decimal"
              autoComplete="off"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0"
              disabled={transaction.busy}
            />
            <Button
              type="submit"
              disabled={transaction.busy || !amount}
              className="shrink-0"
            >
              <CurationIcon />
              {copy.stake}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {copy.minimum} {tokens(data.minStakeAtomic, data.asset.decimals)}{' '}
            {data.asset.symbol} · {copy.gas}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {copy.approveNotice}
          </p>
        </form>
      ) : (
        !data.enabled && (
          <p className="mt-4 text-sm text-muted-foreground">{copy.recovery}</p>
        )
      )}
      {transaction.step !== 'idle' && (
        <div role="status" className="mt-4 rounded-xl bg-muted p-4 text-sm">
          <p>{transaction.step === 'pending' ? copy.pending : copy[transaction.step]}</p>
          {transaction.pending && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button appearance="outline" size="sm" onClick={() => void retry()}>
                {copy.retryReport}
              </Button>
              {txUrl(
                transaction.pending.prepared.chainId,
                transaction.pending.txHash,
              ) && (
                <a
                  className="text-brand-text hover:underline"
                  href={
                    txUrl(
                      transaction.pending.prepared.chainId,
                      transaction.pending.txHash,
                    )!
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {copy.viewTransaction} ↗
                </a>
              )}
            </div>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger-text">
          {error}
        </p>
      )}
      <h3 className="mt-7 font-semibold">{copy.myPositions}</h3>
      {!positions.length && (
        <p className="mt-3 text-sm text-muted-foreground">{copy.noPositions}</p>
      )}
      <div className="mt-3 grid gap-3">
        {positions.map((position) => (
          <SupportPositionCard
            key={`${position.poolId}:${position.address}`}
            position={position}
            language={language}
            disabled={transaction.busy}
            execute={(action, value) => execute(position, action, value)}
          />
        ))}
      </div>
      {!!data.operations?.length && (
        <div className="mt-6 border-t border-border-subtle pt-4">
          <h3 className="text-sm font-medium">{copy.operation}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{copy.countPending}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {data.operations
              .filter((op) => !op.accountId || op.accountId === account?.id)
              .slice(0, 6)
              .map((operation) => (
                <li
                  key={operation.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-muted-foreground">
                    {operation.kind === 'STAKE'
                      ? copy.support
                      : operation.kind === 'REQUEST_EXIT'
                        ? copy.requestExit
                        : operation.kind === 'CANCEL_EXIT'
                          ? copy.cancelExit
                          : copy.finalizeExit}
                  </span>
                  <span>
                    {operation.status === 'CONFIRMED'
                      ? copy.confirmed
                      : ['FAILED', 'REVERTED', 'REPLACED', 'REJECTED'].includes(
                            operation.status,
                          )
                        ? copy.failed
                        : copy.pending}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}
function SupportPositionCard({
  position,
  language,
  disabled,
  execute,
}: {
  position: SupportPosition;
  language: string;
  disabled: boolean;
  execute: (
    action: 'REQUEST_EXIT' | 'CANCEL_EXIT' | 'FINALIZE_EXIT',
    value?: string,
  ) => Promise<void>;
}) {
  const copy = curationCopy(language);
  const active = BigInt(position.principalAtomic) - BigInt(position.exitPendingAtomic);
  const [amount, setAmount] = useState('');
  const [invalid, setInvalid] = useState(false);
  const exitReady =
    !!position.exitAvailableAt && Date.parse(position.exitAvailableAt) <= Date.now();
  const format = (value: string) =>
    `${tokens(value, position.asset.decimals)} ${position.asset.symbol}`;
  return (
    <div className="rounded-xl border border-border-subtle p-4">
      <p className="mb-3 text-xs text-muted-foreground">
        {short(position.address)} · {position.chainId} · {copy.contract}{' '}
        {short(position.vaultAddress)}
      </p>
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-muted-foreground">{copy.active}</dt>
          <dd className="mt-1 font-semibold">{format(active.toString())}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.pendingExit}</dt>
          <dd className="mt-1 font-semibold">{format(position.exitPendingAtomic)}</dd>
        </div>
      </dl>
      {BigInt(position.exitPendingAtomic) > 0n ? (
        <div className="mt-4">
          <p className="text-xs text-muted-foreground">
            {copy.readyAt} ·{' '}
            {position.exitAvailableAt
              ? new Date(position.exitAvailableAt).toLocaleString(language)
              : '—'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={disabled || !exitReady}
              onClick={() => void execute('FINALIZE_EXIT')}
            >
              {copy.finalizeExit}
            </Button>
            <Button
              appearance="outline"
              size="sm"
              disabled={disabled}
              onClick={() => void execute('CANCEL_EXIT')}
            >
              {copy.cancelExit}
            </Button>
          </div>
        </div>
      ) : (
        active > 0n && (
          <form
            className="mt-4 flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              try {
                const atomic = parseSupportAmount(amount, position.asset.decimals);
                if (BigInt(atomic) > active) throw new Error('INVALID_AMOUNT');
                setInvalid(false);
                void execute('REQUEST_EXIT', amount);
              } catch {
                setInvalid(true);
              }
            }}
          >
            <Input
              aria-label={copy.withdrawalAmount}
              placeholder={copy.withdrawalAmount}
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={disabled}
            />
            <Button
              type="submit"
              appearance="outline"
              size="sm"
              disabled={disabled || !amount}
              className="shrink-0"
            >
              {copy.requestExit}
            </Button>
          </form>
        )
      )}
      {invalid && (
        <p role="alert" className="mt-2 text-sm text-danger-text">
          {copy.invalidAmount}
        </p>
      )}
    </div>
  );
}
