import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';
import type { BoutClaimSummary } from '~/lib/rewards/bout-claim';

import { BoutClaimForm } from './bout-claim-form';

const fixture = (): BoutClaimSummary => ({
  network: {
    chainId: 91342,
    name: 'GIWA Sepolia',
    explorerUrl: 'https://sepolia-explorer.giwa.io',
    tokenAddress: `0x${'a'.repeat(40)}`,
    gatewayAddress: `0x${'b'.repeat(40)}`,
    tokenSymbol: 'BOUT',
    tokenDecimals: 18,
  },
  enabled: true,
  unavailableReason: null,
  wallets: [
    {
      id: 'wallet',
      address: `0x${'c'.repeat(40)}`,
      label: 'Primary wallet',
      isPrimary: true,
    },
  ],
  rewards: [
    {
      rewardId: 'reward',
      seasonId: 'season',
      seasonTitle: 'Season 0',
      amountUnits: '5000000000000000001',
      amountAtomic: '5000000000000000001',
      claimId: null,
      status: 'AVAILABLE',
      recipientAddress: null,
      txHash: null,
      reason: null,
    },
  ],
  totals: {
    availableAtomic: '5000000000000000001',
    pendingAtomic: '0',
    claimedAtomic: '0',
  },
});
function render(
  summary: BoutClaimSummary,
  language: 'en' | 'ko' | 'ja' = 'en',
  busy = false,
) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <UiLocaleProvider language={language}>
        <BoutClaimForm
          summary={summary}
          accountId={summary.wallets[0]?.id ?? ''}
          onAccountChange={() => {}}
          onConnect={() => {}}
          onSubmit={() => {
            throw new Error('SSR cannot submit');
          }}
          onRetry={() => {}}
          onRefresh={() => {}}
          busy={busy}
        />
      </UiLocaleProvider>
    </MemoryRouter>,
  );
}

test('simple form clearly identifies gas sponsorship, verified recipient and finalized-only claims in every locale', () => {
  for (const language of ['en', 'ko', 'ja'] as const) {
    const html = render(fixture(), language);
    assert.match(html, /<form/);
    assert.ok(html.includes(`0x${'c'.repeat(40)}`));
    assert.ok(html.includes('BOUT'));
    assert.doesNotMatch(html, /activity\.claim/);
  }
  const html = render(fixture());
  assert.match(html, /Boutlet covers the gas fee/);
  assert.match(html, /Provisional rewards are excluded/);
  assert.match(html, /type="submit"/);
});

test('missing verified wallet and disabled deployment cannot enable claim action', () => {
  const summary = fixture();
  summary.wallets = [];
  summary.enabled = false;
  summary.unavailableReason = 'claims-paused';
  const html = render(summary);
  assert.match(html, /Register at least one verified wallet/);
  assert.match(html, /Reward payments are temporarily paused/);
  assert.match(html, /<button[^>]+type="submit"[^>]+disabled/);
  assert.match(html, /Register wallet/);
});

test('pending and confirmed rewards render durable state and safe transaction links', () => {
  const summary = fixture();
  const hash = `0x${'f'.repeat(64)}`;
  summary.rewards[0] = {
    ...summary.rewards[0],
    status: 'SUBMITTED',
    claimId: 'claim',
    txHash: hash,
    recipientAddress: summary.wallets[0].address,
  };
  const html = render(summary);
  assert.match(html, /Confirming on network/);
  assert.match(html, /Processing continues after you leave/);
  assert.ok(html.includes(`${summary.network.explorerUrl}/tx/${hash}`));
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noreferrer noopener"/);
  assert.match(html, /<button[^>]+type="submit"[^>]+disabled/);
});

test('expired never-sent requests have an explicit retry and cannot use the ordinary bulk action', () => {
  const summary = fixture();
  summary.rewards[0] = {
    ...summary.rewards[0],
    claimId: 'old-claim',
    recipientAddress: summary.wallets[0].address,
    reason: 'claim-expired-unsent-retry',
    retryAuthorizationId: 'old-auth',
  };
  const html = render(summary);
  assert.match(html, /Retry unsent claim/);
  assert.match(html, /original recipient wallet/);
  assert.match(html, /<button[^>]+type="submit"[^>]+disabled/);
});

test('internal payout reasons are localized guidance rather than raw implementation codes', () => {
  for (const reason of [
    'claim-wallet-required',
    'claim-protocol-migration-required',
    'claim-budget-exhausted',
    'claim-reconciliation-required',
    'internal-diagnostic-that-users-cannot-act-on',
  ]) {
    const summary = fixture();
    summary.enabled = false;
    summary.unavailableReason = reason;
    summary.rewards[0].status = 'HELD';
    summary.rewards[0].reason = reason;
    const html = render(summary);
    assert.ok(!html.includes(reason));
    assert.doesNotMatch(html, /Retry unsent claim/);
  }
  const summary = fixture();
  summary.enabled = false;
  summary.unavailableReason = 'claim-protocol-migration-required';
  assert.match(render(summary), /Testnet reward payments are being prepared/);
});
