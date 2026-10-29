import { Button } from '~/components/ui/primitives/button';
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
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { formatLeaderboardAmount } from '~/lib/leaderboard/queries';
import {
  boutClaimReasonKey,
  type BoutClaimSummary,
  boutClaimTransactionUrl,
  isBoutClaimPending,
} from '~/lib/rewards/bout-claim';

function amount(value: string, language: string) {
  return `${formatLeaderboardAmount(value, 18, language)} BOUT`;
}
export function BoutClaimForm({
  summary,
  accountId,
  onAccountChange,
  onConnect,
  onSubmit,
  onRefresh,
  onRetry,
  busy = false,
  recipientLocked = false,
  refreshing = false,
  error,
  progress,
}: {
  summary: BoutClaimSummary;
  accountId: string;
  onAccountChange: (id: string) => void;
  onConnect: () => void;
  onSubmit: () => void;
  onRefresh: () => void;
  onRetry?: (rewardId: string, accountId: string) => void;
  busy?: boolean;
  recipientLocked?: boolean;
  refreshing?: boolean;
  error?: string | null;
  progress?: { accepted: number; total: number } | null;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const selected = summary.wallets.find((wallet) => wallet.id === accountId);
  const available = summary.rewards.filter(
    (reward) =>
      reward.status === 'AVAILABLE' && reward.reason !== 'claim-expired-unsent-retry',
  );
  return (
    <div className="space-y-5">
      <p className="rounded-xl bg-surface-raised p-4 text-sm leading-6 text-muted-foreground">
        {ui('activity.claimTestnetNotice')}
        <br />
        {ui('activity.claimGasSponsored')}
      </p>
      <dl className="grid grid-cols-1 gap-4 rounded-xl border border-border-subtle p-4 @min-[500px]:grid-cols-3">
        {(
          [
            ['claimAvailable', summary.totals.availableAtomic],
            ['claimPending', summary.totals.pendingAtomic],
            ['claimReceived', summary.totals.claimedAtomic],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{ui(`activity.${label}`)}</dt>
            <dd className="mt-1 text-lg font-semibold break-all tabular-nums">
              {amount(value, language)}
            </dd>
          </div>
        ))}
      </dl>
      {!summary.enabled && (
        <p role="status" className="rounded-xl border border-border-subtle p-4 text-sm">
          {ui(
            boutClaimReasonKey(summary.unavailableReason) ?? 'activity.claimUnavailable',
          )}
        </p>
      )}
      <form
        className="space-y-4 rounded-xl border border-border-subtle p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (summary.enabled && selected && available.length && !busy) onSubmit();
        }}
      >
        <h2 className="font-semibold">{ui('activity.claimRecipient')}</h2>
        {summary.wallets.length ? (
          <>
            <Select
              items={summary.wallets.map((wallet) => ({
                value: wallet.id,
                label: `${wallet.label || ui('activity.claimWallet')} · ${wallet.address.slice(0, 8)}…${wallet.address.slice(-6)}`,
              }))}
              value={accountId || null}
              onValueChange={(value) => {
                if (value) onAccountChange(value);
              }}
              disabled={busy || recipientLocked}
            >
              <SelectTrigger
                className="w-full"
                aria-label={ui('activity.claimRecipient')}
              >
                <SelectValue placeholder={ui('activity.claimChooseWallet')} />
              </SelectTrigger>
              <SelectPortal>
                <SelectPositioner alignItemWithTrigger={false}>
                  <SelectPopup>
                    <SelectList>
                      {summary.wallets.map((wallet) => (
                        <SelectItem key={wallet.id} value={wallet.id}>
                          <SelectItemText>
                            {wallet.label || ui('activity.claimWallet')} ·{' '}
                            {wallet.address.slice(0, 8)}…{wallet.address.slice(-6)}
                            {wallet.isPrimary ? ` · ${ui('activity.claimPrimary')}` : ''}
                          </SelectItemText>
                          <SelectItemIndicator />
                        </SelectItem>
                      ))}
                    </SelectList>
                  </SelectPopup>
                </SelectPositioner>
              </SelectPortal>
            </Select>
            {selected && (
              <p className="text-xs break-all text-muted-foreground">
                {selected.address}
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {ui('activity.claimWalletRequired')}
          </p>
        )}
        {recipientLocked && (
          <p role="status" className="text-xs leading-5 text-muted-foreground">
            {ui('activity.claimRecipientLocked')}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            appearance="outline"
            tone="neutral"
            disabled={busy || recipientLocked}
            onClick={onConnect}
          >
            {ui('activity.claimRegisterWallet')}
          </Button>
          <Button
            type="submit"
            disabled={!summary.enabled || !selected || !available.length || busy}
            loading={busy}
          >
            {ui('activity.claimSubmit')}
          </Button>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          {ui('activity.claimFinalOnly')}
        </p>
        {progress && (
          <p role="status" aria-live="polite" className="text-sm">
            {ui('activity.claimProgress', progress)}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger-text">
            {error}
          </p>
        )}
      </form>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">{ui('activity.claimRewardList')}</h2>
        <Button
          size="sm"
          type="button"
          appearance="outline"
          tone="neutral"
          disabled={busy || refreshing}
          loading={refreshing}
          onClick={onRefresh}
        >
          {ui('activity.claimRefresh')}
        </Button>
      </div>
      {isBoutClaimPending(summary) && (
        <p role="status" className="text-sm text-muted-foreground">
          {ui('activity.claimPolling')}
        </p>
      )}
      {summary.rewards.length ? (
        <ul className="divide-y divide-border-subtle">
          {summary.rewards.map((reward) => {
            const retryWallet =
              reward.reason === 'claim-expired-unsent-retry' &&
              reward.retryAuthorizationId &&
              reward.recipientAddress
                ? summary.wallets.find(
                    (wallet) =>
                      wallet.address.toLowerCase() ===
                      reward.recipientAddress!.toLowerCase(),
                  )
                : undefined;
            const url = reward.txHash
              ? boutClaimTransactionUrl(summary, reward.txHash)
              : null;
            return (
              <li key={reward.rewardId} className="space-y-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 text-sm wrap-anywhere">
                    {reward.seasonTitle}
                  </span>
                  <strong className="min-w-0 break-all tabular-nums">
                    {amount(reward.amountAtomic, language)}
                  </strong>
                </div>
                <p className="text-sm text-muted-foreground">
                  {ui(`activity.claimStatus_${reward.status}`)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {ui('activity.claimRewardId', { id: reward.rewardId })}
                </p>
                {reward.recipientAddress && (
                  <p className="text-xs break-all text-muted-foreground">
                    {ui('activity.claimRecipient')}: {reward.recipientAddress}
                  </p>
                )}
                {boutClaimReasonKey(reward.reason) && (
                  <p className="text-xs text-muted-foreground">
                    {ui(boutClaimReasonKey(reward.reason)!)}
                  </p>
                )}
                {reward.status === 'AVAILABLE' &&
                  reward.reason === 'claim-expired-unsent-retry' && (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">
                        {ui('activity.claimRetryUnsentHint')}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        appearance="outline"
                        disabled={
                          !summary.enabled ||
                          busy ||
                          !retryWallet ||
                          !onRetry ||
                          (recipientLocked && retryWallet.id !== accountId)
                        }
                        onClick={() => {
                          if (retryWallet) onRetry?.(reward.rewardId, retryWallet.id);
                        }}
                      >
                        {ui('activity.claimRetryUnsent')}
                      </Button>
                    </div>
                  )}
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-block text-xs break-all text-brand-text underline underline-offset-4"
                  >
                    {ui('activity.claimTransaction')} · {reward.txHash!.slice(0, 10)}…
                    {reward.txHash!.slice(-8)}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-6 text-sm text-muted-foreground">{ui('activity.claimEmpty')}</p>
      )}
    </div>
  );
}
