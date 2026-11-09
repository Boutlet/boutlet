import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Address, Hex } from 'viem';

import type { SupportPreparation } from '../api/curation/unified-curation.api';
import {
  replaceSupportSubmission,
  type SupportSubmission,
  terminalSupportOperation,
} from './support-curation-submission';
const address = `0x${'1'.repeat(40)}` as Address;
const vault = `0x${'2'.repeat(40)}` as Address;
const originalHash = `0x${'a'.repeat(64)}` as Hex;
const replacementHash = `0x${'b'.repeat(64)}` as Hex;
const data = '0x12345678' as Hex;
const prepared = {
  prepareId: 'intent',
  transaction: { from: address, to: vault, data },
} as SupportPreparation;
const current: SupportSubmission = { prepared, txHash: originalHash };
const original = {
  hash: originalHash,
  from: address,
  to: vault,
  input: data,
  value: 0n,
  nonce: 12,
};
const repriced = { ...original, hash: replacementHash };

describe('support transaction replacement recovery', () => {
  it('follows an identical nonce/call speed-up and retains old hash history for reload', () => {
    const next = replaceSupportSubmission(current, original, repriced);
    assert.equal(next.txHash, replacementHash);
    assert.deepEqual(next.previousTxHashes, [originalHash]);
    assert.equal(next.prepared, prepared);
    assert.equal(next.replacementTxHash, undefined);
  });
  it('never reports cancellation, another call, another account/value or nonce as the prepared operation', () => {
    for (const changed of [
      { ...repriced, to: address, input: '0x' as Hex },
      { ...repriced, input: '0x87654321' as Hex },
      { ...repriced, from: vault },
      { ...repriced, value: 1n },
      { ...repriced, nonce: 13 },
    ]) {
      const next = replaceSupportSubmission(current, original, changed);
      assert.equal(next.txHash, originalHash);
      assert.equal(next.replacementTxHash, replacementHash);
      assert.equal(terminalSupportOperation(next, []), undefined);
    }
  });
  it('does not restart recovery for the same cancellation event', () => {
    const cancellation = { ...repriced, to: address, input: '0x' as Hex };
    const next = replaceSupportSubmission(current, original, cancellation);
    assert.equal(replaceSupportSubmission(next, original, cancellation), next);
  });
  it('ignores a stale watcher after a newer transaction has already replaced it', () => {
    const next = replaceSupportSubmission(current, original, repriced);
    assert.equal(replaceSupportSubmission(next, original, repriced), next);
  });
  it('does not clear pending on generic errors or a superseded hash terminal result', () => {
    const next = replaceSupportSubmission(current, original, repriced);
    assert.equal(
      terminalSupportOperation(next, [
        { txHash: originalHash, prepareId: 'intent', status: 'REPLACED' },
        { txHash: replacementHash, prepareId: 'intent', status: 'FAILED' },
        { txHash: replacementHash, prepareId: 'intent', status: 'REJECTED' },
      ]),
      undefined,
    );
  });
  it('releases only after canonical terminal proof, including a server-followed replacement after reload', () => {
    for (const status of ['CONFIRMED', 'REVERTED', 'REPLACED']) {
      const op = { txHash: originalHash, status };
      assert.equal(terminalSupportOperation(current, [op]), op);
    }
    const recovered = {
      txHash: replacementHash,
      prepareId: 'intent',
      status: 'CONFIRMED',
    };
    assert.equal(terminalSupportOperation(current, [recovered]), recovered);
    assert.equal(
      terminalSupportOperation(current, [{ ...recovered, prepareId: 'another' }]),
      undefined,
    );
  });
});
