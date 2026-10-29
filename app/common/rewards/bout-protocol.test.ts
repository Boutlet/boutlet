import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  deriveDomainKey,
  deriveFundingKey,
  derivePayoutId,
  deriveSeasonFundingKey,
  hashClaim,
  hashFundingLegId,
  parseClaim,
  unitsToAtomic,
} from './bout-protocol';

test('WebApp settlement IDs and EIP-712 encoding match the released Solidity protocol vector', () => {
  const vector = JSON.parse(
    readFileSync(new URL('./bout-protocol-vectors.json', import.meta.url), 'utf8'),
  );
  assert.equal(derivePayoutId('reward-immutable-1', 0), vector.message.claimId32);
  assert.equal(deriveDomainKey('season-0', 0), vector.message.domainKey32);
  assert.equal(deriveFundingKey('platform-lot-0'), vector.message.fundingKey32);
  assert.equal(hashFundingLegId('leg-1'), vector.message.fundingLegIdHash32);
  const claim = parseClaim(vector.message);
  assert.equal(hashClaim(91342, vector.domain.verifyingContract, claim), vector.digest);
  assert.equal(unitsToAtomic('1250000', '1000000000000', '1'), 1250000000000000000n);
});

test('season funding keys stay independent of Bout and payout keys across environments and seasons', () => {
  const first = deriveSeasonFundingKey('season-0', 0);
  assert.equal(first, deriveSeasonFundingKey('season-0', 0));
  assert.notEqual(first, deriveSeasonFundingKey('season-1', 0));
  assert.notEqual(first, deriveSeasonFundingKey('season-0', 1));
  assert.notEqual(first, derivePayoutId('season-0', 0));
  assert.throws(() => deriveSeasonFundingKey('', 0));
  assert.throws(() => deriveSeasonFundingKey('season-0', 2));
});
