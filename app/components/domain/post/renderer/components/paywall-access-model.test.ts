import assert from 'node:assert/strict';
import { test } from 'node:test';

import type {
  BundlePaywallAccess,
  DraftBundlePaywall,
} from '~/lib/api/posts/types/post.types';

import {
  formatPaywallDate,
  getPaywallAccessView,
  paywallTransactionHref,
} from './paywall-access-model';

const now = Date.parse('2026-10-26T00:00:00Z');
const purchase = {
  network: 'giwa-sepolia',
  priceDisplay: '1',
  tokenSymbol: 'tUSDC',
  txHash: null,
  createdAt: '2026-10-25T00:00:00Z',
} as BundlePaywallAccess['purchase'];
const grant = (
  grantType: string,
  patch: Partial<BundlePaywallAccess> = {},
): BundlePaywallAccess => ({
  userId: 'viewer',
  grantType,
  isActive: true,
  expiresAt: null,
  revokedAt: null,
  purchase: null,
  ...patch,
});
const bundle = (
  accesses: BundlePaywallAccess[] = [],
  patch: Partial<DraftBundlePaywall> = {},
): DraftBundlePaywall => ({ accesses, ...patch }) as DraftBundlePaywall;

test('author role wins regardless of order; a real purchase beats unrelated grants', () => {
  const grants = [grant('GIFT'), grant('PURCHASE', { purchase }), grant('AUTHOR')];
  assert.deepEqual(getPaywallAccessView(bundle(grants), now), { kind: 'author' });
  assert.deepEqual(getPaywallAccessView(bundle(grants.slice(0, 2)), now), {
    kind: 'purchased',
    purchase,
  });
});

test('non-purchase grants and missing receipts never create a purchase detail action', () => {
  for (const type of ['ADMIN', 'PROMOTION', 'COUPON', 'GIFT', 'SYSTEM', 'PURCHASE']) {
    assert.deepEqual(getPaywallAccessView(bundle([grant(type)]), now), {
      kind: 'available',
    });
  }
  assert.deepEqual(getPaywallAccessView(bundle([grant('GIFT', { purchase })]), now), {
    kind: 'available',
  });
});

test('expired, revoked or inactive grants do not claim a purchase', () => {
  for (const patch of [
    { isActive: false },
    { revokedAt: '2026-10-25T00:00:00Z' },
    { expiresAt: '2026-10-26T00:00:00Z' },
    { expiresAt: 'invalid' },
  ]) {
    assert.equal(
      getPaywallAccessView(bundle([grant('PURCHASE', { purchase, ...patch })]), now).kind,
      'available',
    );
  }
});

test('scheduled public content has a public label only once its unlock time is reached', () => {
  assert.equal(
    getPaywallAccessView(
      bundle([], {
        freeUnlockEnabled: true,
        freeUnlockAt: new Date(now).toISOString(),
      }),
      now,
    ).kind,
    'public',
  );
  assert.equal(
    getPaywallAccessView(
      bundle([], {
        freeUnlockEnabled: true,
        freeUnlockAt: new Date(now + 1).toISOString(),
      }),
      now,
    ).kind,
    'available',
  );
  assert.equal(
    getPaywallAccessView(
      bundle([], {
        freeUnlockEnabled: false,
        freeUnlockAt: new Date(now - 1).toISOString(),
      }),
      now,
    ).kind,
    'available',
  );
});

test('transaction links use configured explorers and tolerate missing/unknown data', () => {
  assert.equal(
    paywallTransactionHref('giwa-sepolia', '0x123'),
    'https://sepolia-explorer.giwa.io/tx/0x123',
  );
  assert.equal(paywallTransactionHref('giwa-sepolia', null), null);
  assert.equal(paywallTransactionHref('unknown', '0x123'), null);
  assert.equal(
    paywallTransactionHref('giwa-sepolia', 'a/b'),
    'https://sepolia-explorer.giwa.io/tx/a%2Fb',
  );
});

test('old incomplete receipts never display Invalid Date', () => {
  assert.equal(formatPaywallDate(null, 'ko'), '—');
  assert.equal(formatPaywallDate('invalid', 'en'), '—');
  assert.match(formatPaywallDate('2026-10-26T00:00:00Z', 'en'), /2026/);
});
