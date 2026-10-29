import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  boutClaimIdempotencyKey,
  boutClaimReasonKey,
  type BoutClaimSummary,
  boutClaimTransactionUrl,
  claimAvailableBoutRewards,
  isBoutClaimPending,
  loadBoutClaimSummary,
  parseBoutClaimSummary,
  submitBoutClaim,
} from './bout-claim';

export function claimFixture(): BoutClaimSummary {
  return {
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
        id: 'wallet-one',
        address: `0x${'c'.repeat(40)}`,
        label: 'My wallet',
        isPrimary: true,
      },
    ],
    rewards: [
      {
        rewardId: 'reward-one',
        seasonId: 'season-zero',
        seasonTitle: 'Season 0',
        amountUnits: '9007199254740993000000000000000001',
        amountAtomic: '9007199254740993000000000000000001',
        claimId: null,
        status: 'AVAILABLE',
        recipientAddress: null,
        txHash: null,
        reason: null,
        retryAuthorizationId: null,
      },
    ],
    totals: {
      availableAtomic: '9007199254740993000000000000000001',
      pendingAtomic: '0',
      claimedAtomic: '0',
    },
  };
}
const signal = () => new AbortController().signal;
const uuid = 'a4bfc5d6-1234-4567-8abc-123456789abc';

test('validates network, unsigned atomic precision, unique rewards and safe explorer links', () => {
  const summary = claimFixture();
  assert.deepEqual(parseBoutClaimSummary(summary), summary);
  for (const change of [
    (s: any) => (s.network.chainId = 1),
    (s: any) => (s.network.tokenDecimals = 6),
    (s: any) => (s.network.explorerUrl = 'javascript:alert(1)'),
    (s: any) => (s.network.explorerUrl = 'https://name:secret@example.test'),
    (s: any) => (s.totals.availableAtomic = '1.5'),
    (s: any) => (s.rewards[0].amountAtomic = Number.MAX_SAFE_INTEGER),
    (s: any) => s.rewards.push(s.rewards[0]),
    (s: any) => (s.wallets[0].address = '0x0'),
    (s: any) => (s.rewards[0].txHash = 'javascript:alert(1)'),
  ]) {
    const input = structuredClone(summary);
    change(input);
    assert.throws(() => parseBoutClaimSummary(input));
  }
  const hash = `0x${'f'.repeat(64)}`;
  assert.equal(
    boutClaimTransactionUrl(summary, hash),
    `${summary.network.explorerUrl}/tx/${hash}`,
  );
  assert.equal(boutClaimTransactionUrl(summary, 'javascript:bad'), null);
});

test('request keys survive retries and refresh, while viewer/reward/recipient scopes stay separate', () => {
  const stored = new Map<string, string>();
  let generated = 0;
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => {
      stored.set(key, value);
    },
  };
  const generate = () => {
    generated++;
    return uuid;
  };
  assert.equal(
    boutClaimIdempotencyKey(
      'viewer-keys',
      'reward-keys',
      'wallet-one',
      storage,
      generate,
    ),
    uuid,
  );
  assert.equal(
    boutClaimIdempotencyKey('viewer-keys', 'reward-keys', 'wallet-one', storage, () => {
      throw new Error('must reuse');
    }),
    uuid,
  );
  boutClaimIdempotencyKey('viewer-other', 'reward-keys', 'wallet-one', storage, generate);
  boutClaimIdempotencyKey('viewer-keys', 'reward-other', 'wallet-one', storage, generate);
  boutClaimIdempotencyKey(
    'viewer-keys',
    'reward-keys',
    'wallet-other',
    storage,
    generate,
  );
  assert.equal(stored.size, 4);
  assert.equal(generated, 4);
});

test('API uses cookie authentication/no-store and never sends client amount, calldata or signatures', async (t) => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), init: init ?? {} });
    return Response.json(
      String(url).endsWith('/claims')
        ? { claimId: 'claim-one', status: 'AUTHORIZED' }
        : claimFixture(),
    );
  });
  await loadBoutClaimSummary(signal());
  await submitBoutClaim(
    { rewardId: 'reward-one', userAccountId: 'wallet-one', idempotencyKey: uuid },
    signal(),
  );
  assert.equal(calls[0].url, '/api/rewards/bout/giwa-sepolia');
  for (const call of calls) {
    assert.equal(call.init.credentials, 'include');
    assert.equal(call.init.cache, 'no-store');
    assert.equal(call.init.redirect, 'error');
  }
  assert.deepEqual(JSON.parse(calls[1].init.body as string), {
    rewardId: 'reward-one',
    userAccountId: 'wallet-one',
    idempotencyKey: uuid,
  });
});

test('a batch sends AVAILABLE rewards once, sequentially, while retaining partial progress', async () => {
  const summary = claimFixture();
  summary.rewards.push(
    { ...summary.rewards[0], rewardId: 'reward-two' },
    {
      ...summary.rewards[0],
      rewardId: 'already-pending',
      status: 'SUBMITTED',
      claimId: 'claim-old',
    },
  );
  let active = 0;
  const sent: string[] = [];
  const progress: number[] = [];
  const result = await claimAvailableBoutRewards({
    accountId: 'wallet-one',
    signal: signal(),
    isCurrent: () => true,
    load: async () => structuredClone(summary),
    key: async (id) => `stable-${id}`,
    submit: async (input) => {
      assert.equal(++active, 1);
      sent.push(input.rewardId);
      const reward = summary.rewards.find((r) => r.rewardId === input.rewardId)!;
      reward.status = 'AUTHORIZED';
      reward.claimId = `claim-${input.rewardId}`;
      active--;
      return { claimId: reward.claimId, status: reward.status };
    },
    onProgress: (accepted) => progress.push(accepted),
  });
  assert.deepEqual(sent, ['reward-one', 'reward-two']);
  assert.deepEqual(progress, [1, 2]);
  assert.equal(result.accepted, 2);
  assert.equal(isBoutClaimPending(result.summary), true);
});

test('lost response reconciles a durable authorization before continuing and never repeats POST', async () => {
  const summary = claimFixture();
  let sent = 0;
  let loaded = 0;
  const result = await claimAvailableBoutRewards({
    accountId: 'wallet-one',
    signal: signal(),
    isCurrent: () => true,
    load: async () => {
      loaded++;
      return structuredClone(summary);
    },
    key: async () => uuid,
    submit: async () => {
      sent++;
      summary.rewards[0].status = 'SUBMITTED';
      summary.rewards[0].claimId = 'claim-accepted';
      throw new Error('connection lost');
    },
  });
  assert.equal(sent, 1);
  assert.equal(result.accepted, 1);
  assert.ok(loaded >= 2);
});

test('a rejected second request reports first acceptance and leaves later rewards unsent', async () => {
  const summary = claimFixture();
  summary.rewards.push(
    { ...summary.rewards[0], rewardId: 'reward-two' },
    { ...summary.rewards[0], rewardId: 'reward-three' },
  );
  const sent: string[] = [];
  let accepted = 0;
  await assert.rejects(
    claimAvailableBoutRewards({
      accountId: 'wallet-one',
      signal: signal(),
      isCurrent: () => true,
      load: async () => structuredClone(summary),
      key: async () => uuid,
      submit: async (input) => {
        sent.push(input.rewardId);
        if (input.rewardId === 'reward-two') throw new Error('rejected');
        summary.rewards[0].status = 'AUTHORIZED';
        return { claimId: 'claim-one', status: 'AUTHORIZED' };
      },
      onProgress: (count) => (accepted = count),
    }),
  );
  assert.deepEqual(sent, ['reward-one', 'reward-two']);
  assert.equal(accepted, 1);
});

test('session changes and unavailable/foreign recipient checks stop before another mutation', async () => {
  const summary = claimFixture();
  let current = true;
  let sent = 0;
  await assert.rejects(
    claimAvailableBoutRewards({
      accountId: 'wallet-one',
      signal: signal(),
      isCurrent: () => current,
      load: async () => summary,
      key: async () => {
        current = false;
        return uuid;
      },
      submit: async () => {
        sent++;
        return { claimId: 'claim', status: 'AUTHORIZED' };
      },
    }),
    /session-changed/,
  );
  assert.equal(sent, 0);
  for (const accountId of ['unowned-wallet', 'wallet-one']) {
    summary.enabled = accountId !== 'wallet-one';
    await assert.rejects(
      claimAvailableBoutRewards({
        accountId,
        signal: signal(),
        isCurrent: () => true,
        load: async () => summary,
        key: async () => uuid,
        submit: async () => {
          throw new Error('must not submit');
        },
      }),
      /claim-unavailable/,
    );
  }
});

test('later rewards changed by another tab are skipped and a revoked recipient stops the batch', async () => {
  for (const revoke of [false, true]) {
    const summary = claimFixture();
    summary.rewards.push({ ...summary.rewards[0], rewardId: 'reward-two' });
    const sent: string[] = [];
    const operation = claimAvailableBoutRewards({
      accountId: 'wallet-one',
      signal: signal(),
      isCurrent: () => true,
      load: async () => structuredClone(summary),
      key: async () => uuid,
      submit: async (input) => {
        sent.push(input.rewardId);
        summary.rewards[0].status = 'AUTHORIZED';
        summary.rewards[1].status = 'HELD';
        if (revoke) summary.wallets = [];
        return { claimId: 'claim-one', status: 'AUTHORIZED' };
      },
    });
    if (revoke) await assert.rejects(operation, /claim-unavailable/);
    else await operation;
    assert.deepEqual(sent, ['reward-one']);
  }
});

test('only explicit unsent-expiry retry reissues to the original registered recipient and keys each authorization generation', async () => {
  const summary = claimFixture();
  summary.rewards[0] = {
    ...summary.rewards[0],
    claimId: 'claim-existing',
    recipientAddress: summary.wallets[0].address,
    reason: 'claim-expired-unsent-retry',
    retryAuthorizationId: 'expired-auth-one',
  };
  let sent = 0;
  const tokens: string[] = [];
  const dependencies = {
    accountId: 'wallet-one',
    signal: signal(),
    isCurrent: () => true,
    load: async () => structuredClone(summary),
    key: async (_rewardId: string, token?: string) => {
      tokens.push(token ?? 'initial');
      return uuid;
    },
    submit: async () => {
      sent++;
      summary.rewards[0].status = 'AUTHORIZED';
      return { claimId: 'claim-existing', status: 'AUTHORIZED' };
    },
  };
  const normal = await claimAvailableBoutRewards(dependencies);
  assert.equal(normal.total, 0);
  assert.equal(sent, 0);
  await claimAvailableBoutRewards({ ...dependencies, retryRewardId: 'reward-one' });
  assert.equal(sent, 1);
  assert.deepEqual(tokens, ['expired-auth-one']);
  summary.rewards[0].status = 'AVAILABLE';
  summary.wallets.push({
    ...summary.wallets[0],
    id: 'wallet-other',
    address: `0x${'d'.repeat(40)}`,
  });
  await assert.rejects(
    claimAvailableBoutRewards({
      ...dependencies,
      accountId: 'wallet-other',
      retryRewardId: 'reward-one',
    }),
    /claim-unavailable/,
  );
  assert.equal(sent, 1);
  const storage = new Map<string, string>();
  let issued = 0;
  const store = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
  };
  const random = () => {
    issued++;
    return uuid;
  };
  boutClaimIdempotencyKey(
    'retry-viewer',
    'reward',
    'wallet',
    store,
    random,
    'expired-auth-one',
  );
  boutClaimIdempotencyKey(
    'retry-viewer',
    'reward',
    'wallet',
    store,
    () => {
      throw new Error('must retain key');
    },
    'expired-auth-one',
  );
  boutClaimIdempotencyKey(
    'retry-viewer',
    'reward',
    'wallet',
    store,
    random,
    'expired-auth-two',
  );
  assert.equal(issued, 2);
  assert.equal(storage.size, 2);
});

test('common reason categories offer plain localized actions and reserve retry hints for explicit safe recovery', () => {
  assert.equal(
    boutClaimReasonKey('claim-wallet-required'),
    'activity.claimWalletRequired',
  );
  assert.equal(
    boutClaimReasonKey('claim-protocol-migration-required'),
    'activity.claimServicePreparing',
  );
  assert.equal(boutClaimReasonKey('claims-paused'), 'activity.claimServicePaused');
  assert.equal(
    boutClaimReasonKey('claim-budget-exhausted'),
    'activity.claimBudgetUnavailable',
  );
  assert.equal(
    boutClaimReasonKey('claim-reconciliation-required'),
    'activity.claimPaymentReview',
  );
  assert.equal(boutClaimReasonKey('claim-expired-unsent-retry'), null);
  assert.equal(boutClaimReasonKey('unknown-internal-error'), 'activity.claimUnavailable');
});
