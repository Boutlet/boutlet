import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  hydratePaywallSalePolicy,
  parsePaywallSalePolicy,
  settingsSalePolicyJson,
} from './paywall-sale-policy';

const deadline = '2026-11-02T00:00:00.000Z';
test('omitted policy preserves legacy state while explicit unlimited is an intentional policy', () => {
  assert.equal(parsePaywallSalePolicy(''), undefined);
  assert.equal(parsePaywallSalePolicy(), undefined);
  assert.deepEqual(
    parsePaywallSalePolicy('{"saleEndsAt":null,"freeUnlockAfterSale":false}'),
    { saleEndsAt: null, freeUnlockAfterSale: false },
  );
  assert.deepEqual(
    parsePaywallSalePolicy(
      '{"saleEndsAt":"2026-11-02T09:00:00+09:00","freeUnlockAfterSale":true}',
    ),
    { saleEndsAt: deadline, freeUnlockAfterSale: true },
  );
  for (const value of [
    '{',
    '[]',
    '{}',
    '{"saleEndsAt":null,"freeUnlockAfterSale":true}',
    '{"saleEndsAt":"2026-02-30T00:00:00Z","freeUnlockAfterSale":false}',
    '{"saleEndsAt":"2026-11-02","freeUnlockAfterSale":false}',
  ])
    assert.throws(() => parsePaywallSalePolicy(value));
});

test('hydrates absolute sale release without rewriting historical independent free-release schedules', () => {
  const base = {
    saleEndsAt: deadline,
    freeUnlockEnabled: true,
    freeUnlockAt: deadline,
    freeUnlockDelaySec: null,
  };
  assert.deepEqual(parsePaywallSalePolicy(hydratePaywallSalePolicy(base)), {
    saleEndsAt: deadline,
    freeUnlockAfterSale: true,
  });
  assert.deepEqual(
    parsePaywallSalePolicy(
      hydratePaywallSalePolicy({ ...base, freeUnlockEnabled: false, freeUnlockAt: null }),
    ),
    { saleEndsAt: deadline, freeUnlockAfterSale: false },
  );
  assert.equal(
    hydratePaywallSalePolicy({ ...base, saleEndsAt: null, freeUnlockDelaySec: 3600 }),
    '',
  );
  assert.equal(
    hydratePaywallSalePolicy({
      ...base,
      freeUnlockAt: '2026-11-03T00:00:00Z',
      freeUnlockDelaySec: 3600,
    }),
    '',
  );
});

test('new and changed Apply are explicit; metadata-only and published Apply preserve original policy bytes', () => {
  const form = {
    changed: false,
    published: false,
    enabled: false,
    saleEndsAt: '',
    freeUnlockAfterSale: false,
  };
  assert.deepEqual(parsePaywallSalePolicy(settingsSalePolicyJson(form)), {
    saleEndsAt: null,
    freeUnlockAfterSale: false,
  });
  assert.equal(settingsSalePolicyJson({ ...form, initial: '' }), '');
  const original = '{ "freeUnlockAfterSale":true, "saleEndsAt":"2026-11-02T00:00:00Z" }';
  assert.equal(settingsSalePolicyJson({ ...form, initial: original }), original);
  assert.equal(
    settingsSalePolicyJson({
      ...form,
      initial: original,
      published: true,
      changed: true,
    }),
    original,
  );
  assert.deepEqual(
    parsePaywallSalePolicy(
      settingsSalePolicyJson({
        ...form,
        initial: original,
        changed: true,
        enabled: true,
        saleEndsAt: deadline,
        freeUnlockAfterSale: true,
      }),
    ),
    { saleEndsAt: deadline, freeUnlockAfterSale: true },
  );
  assert.throws(() => settingsSalePolicyJson({ ...form, changed: true, enabled: true }));
});

test('disabled stale schedules and independent delays remain legacy omissions on hydration', () => {
  const base = {
    saleEndsAt: '2026-11-01T00:00:00Z',
    freeUnlockEnabled: false,
    freeUnlockAt: null,
    freeUnlockDelaySec: null,
  };
  assert.equal(
    hydratePaywallSalePolicy({ ...base, freeUnlockAt: '2026-11-01T00:00:00Z' }),
    '',
  );
  assert.equal(hydratePaywallSalePolicy({ ...base, freeUnlockDelaySec: 60 }), '');
  assert.equal(
    hydratePaywallSalePolicy({
      ...base,
      freeUnlockEnabled: true,
      freeUnlockAt: base.saleEndsAt,
      freeUnlockDelaySec: 60,
    }),
    '',
  );
});

test('quantity limits round-trip independently of the sale deadline', () => {
  const schedule = { saleEndsAt: null, freeUnlockAfterSale: false };
  for (const maxSupply of [3, null]) {
    assert.deepEqual(parsePaywallSalePolicy(JSON.stringify({ ...schedule, maxSupply })), {
      ...schedule,
      maxSupply,
    });
  }
  for (const maxSupply of [0, -1, 2.5, 10_001, '3'])
    assert.throws(() =>
      parsePaywallSalePolicy(JSON.stringify({ ...schedule, maxSupply })),
    );
  assert.deepEqual(
    parsePaywallSalePolicy(
      hydratePaywallSalePolicy({
        saleEndsAt: null,
        maxSupply: 3,
        limitedSaleEnabled: true,
        freeUnlockEnabled: false,
        freeUnlockAt: null,
        freeUnlockDelaySec: null,
      }),
    ),
    { ...schedule, maxSupply: 3 },
  );
});
