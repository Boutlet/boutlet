import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getPostPublicAccess, isPaywallPubliclyAccessible } from './post-access';

const now = Date.parse('2026-09-22T12:00:00Z');
const paid = { scope: 'BLOCK', freeUnlockEnabled: false, freeUnlockAt: null };
const unlocked = {
  scope: 'BLOCK',
  freeUnlockEnabled: true,
  freeUnlockAt: '2026-09-22T12:00:00Z',
};
const document = { blocks: [{ type: 'paragraph' }, { type: 'paywall', key: 'part' }] };

describe('public post access used by JSON-LD and paywall markup', () => {
  it('does not confuse a purchaser/author resource with free access', () => {
    assert.deepEqual(
      getPostPublicAccess({
        accessMode: 'BLOCK_PAYWALL',
        document,
        paywallsByKey: { part: paid },
        now,
      }),
      {
        isAccessibleForFree: false,
        paidCssSelectors: ['.post-paid-block'],
      },
    );
  });
  it('uses one explicit snapshot and unlocks at the exact public release time', () => {
    assert.equal(isPaywallPubliclyAccessible(unlocked, now - 1), false);
    assert.equal(isPaywallPubliclyAccessible(unlocked, now), true);
    assert.deepEqual(
      getPostPublicAccess({
        accessMode: 'BLOCK_PAYWALL',
        document,
        paywallsByKey: { part: unlocked },
        now,
      }),
      {
        isAccessibleForFree: true,
        paidCssSelectors: [],
      },
    );
  });
  it('requires all present block paywalls to be public and ignores removed blocks', () => {
    assert.equal(
      getPostPublicAccess({
        accessMode: 'BLOCK_PAYWALL',
        document,
        paywallsByKey: { part: unlocked, removed: paid },
        now,
      }).isAccessibleForFree,
      true,
    );
    assert.equal(
      getPostPublicAccess({
        accessMode: 'BLOCK_PAYWALL',
        document: { blocks: [...document.blocks, { type: 'paywall', key: 'second' }] },
        paywallsByKey: { part: unlocked },
        lockedPaywallsByKey: { second: paid },
        now,
      }).isAccessibleForFree,
      false,
    );
    assert.equal(
      getPostPublicAccess({
        accessMode: 'BLOCK_PAYWALL',
        document: { blocks: [] },
        paywallsByKey: { removed: paid },
        now,
      }).isAccessibleForFree,
      true,
    );
  });
  it('does not infer public access from absent, deleted, or invalid metadata', () => {
    for (const paywall of [
      undefined,
      { ...unlocked, deletedAt: '2026-01-01' },
      { ...unlocked, freeUnlockAt: 'invalid' },
      { ...unlocked, freeUnlockEnabled: false },
    ]) {
      assert.equal(isPaywallPubliclyAccessible(paywall, now), false);
    }
    assert.equal(
      getPostPublicAccess({ accessMode: 'BLOCK_PAYWALL', document, now })
        .isAccessibleForFree,
      false,
    );
    assert.equal(
      getPostPublicAccess({ accessMode: 'BLOCK_PAYWALL', now }).isAccessibleForFree,
      false,
    );
  });
  it('marks the whole premium region and removes its marker after scheduled unlock', () => {
    assert.deepEqual(
      getPostPublicAccess({
        accessMode: 'PREMIUM',
        paywallsByKey: { post: { ...paid, scope: 'POST' } },
        now,
      }),
      {
        isAccessibleForFree: false,
        paidCssSelectors: ['.post-paid-content'],
      },
    );
    assert.deepEqual(
      getPostPublicAccess({
        accessMode: 'PREMIUM',
        paywallsByKey: { post: { ...unlocked, scope: 'POST' } },
        now,
      }),
      {
        isAccessibleForFree: true,
        paidCssSelectors: [],
      },
    );
    assert.equal(
      getPostPublicAccess({
        accessMode: 'PREMIUM',
        paywallsByKey: { part: unlocked },
        now,
      }).isAccessibleForFree,
      false,
    );
  });
  it('keeps free posts free without paywall selectors', () => {
    assert.deepEqual(getPostPublicAccess({ accessMode: 'FREE', now }), {
      isAccessibleForFree: true,
      paidCssSelectors: [],
    });
  });
});
