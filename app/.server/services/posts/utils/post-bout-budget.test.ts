import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readPublishedPostBoutBountyBudget } from './post-bout-budget';

const now = new Date('2026-10-13T12:00:00Z');
const target = { boutId: 'topic', missionId: null };
const snapshot = {
  version: 1,
  bountyId: 'bounty',
  ...target,
  publishedAt: '2026-10-13T00:00:00Z',
  budgetUnits: '100000000',
  unitSymbol: 'BOUT',
  unitDecimals: 6,
};

test('projects only an explicit, valid publication snapshot', () => {
  assert.deepEqual(
    readPublishedPostBoutBountyBudget(
      {
        privateData: 'secret',
        adminBoutBountyBudget: { ...snapshot, privatePolicy: 'secret' },
      },
      target,
      now,
    ),
    snapshot,
  );
  const big = { ...snapshot, budgetUnits: '1'.repeat(78), unitDecimals: 18 };
  assert.deepEqual(
    readPublishedPostBoutBountyBudget({ adminBoutBountyBudget: big }, target, now),
    big,
  );
});
test('rejects foreign, future, malformed or nonpositive publication snapshots', () => {
  for (const patch of [
    { version: 2 },
    { bountyId: '' },
    { bountyId: 'b'.repeat(33) },
    { boutId: 'foreign' },
    { missionId: 'foreign' },
    { publishedAt: 'bad' },
    { publishedAt: '2026-10-14T00:00:00Z' },
    { budgetUnits: '0' },
    { budgetUnits: '-1' },
    { budgetUnits: '1e8' },
    { budgetUnits: 100 },
    { budgetUnits: '1'.repeat(79) },
    { budgetUnits: '9'.repeat(78) },
    { unitDecimals: -1 },
    { unitDecimals: 19 },
    { unitDecimals: 1.5 },
    { unitDecimals: '6' },
    { unitSymbol: ' ' },
    { unitSymbol: 'a'.repeat(33) },
  ])
    assert.equal(
      readPublishedPostBoutBountyBudget(
        { adminBoutBountyBudget: { ...snapshot, ...patch } },
        target,
        now,
      ),
      null,
    );
  for (const extra of [null, [], {}, { adminBoutBountyBudget: [] }])
    assert.equal(readPublishedPostBoutBountyBudget(extra, target, now), null);
});
