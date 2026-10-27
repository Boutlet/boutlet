import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getPaywallSaleState } from './paywall-sale-status';

const deadline = '2026-11-01T00:00:00.000Z';
const at = Date.parse(deadline);

test('unlimited and invalid dates cannot close a sale or expose content', () => {
  assert.equal(getPaywallSaleState({}, at).state, 'selling');
  const invalid = getPaywallSaleState(
    { saleEndsAt: 'invalid', freeUnlockEnabled: true, freeUnlockAt: 'invalid' },
    at,
  );
  assert.equal(invalid.state, 'selling');
  assert.equal(invalid.showDeadline, false);
});

test('non-free sale is visible until the exact cutoff and then closes', () => {
  const policy = { saleEndsAt: deadline };
  assert.equal(getPaywallSaleState(policy, at - 1).state, 'selling');
  assert.equal(getPaywallSaleState(policy, at - 1).nextBoundary, at);
  assert.equal(getPaywallSaleState(policy, at).state, 'ended');
  assert.equal(getPaywallSaleState(policy, at + 1).state, 'ended');
  assert.equal(getPaywallSaleState(policy, at - 1).showDeadline, true);
});

test('free-at-cutoff hides sale messaging and requests server publication at the boundary', () => {
  const policy = {
    saleEndsAt: deadline,
    freeUnlockEnabled: true,
    freeUnlockAt: '2026-11-01T09:00:00+09:00',
  };
  assert.equal(getPaywallSaleState(policy, at - 1).state, 'selling');
  assert.equal(getPaywallSaleState(policy, at - 1).showDeadline, false);
  assert.equal(getPaywallSaleState(policy, at).state, 'public');
  assert.equal(getPaywallSaleState(policy, at).showDeadline, false);
});

test('legacy later unlock retains the closed interval and disabled unlock never opens', () => {
  const later = new Date(at + 60_000).toISOString();
  assert.equal(
    getPaywallSaleState(
      { saleEndsAt: deadline, freeUnlockEnabled: true, freeUnlockAt: later },
      at,
    ).state,
    'ended',
  );
  assert.equal(
    getPaywallSaleState(
      { saleEndsAt: deadline, freeUnlockEnabled: true, freeUnlockAt: later },
      at,
    ).showDeadline,
    true,
  );
  assert.equal(
    getPaywallSaleState({ freeUnlockEnabled: false, freeUnlockAt: deadline }, at).state,
    'selling',
  );
});
