import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  clearCurationSubmission,
  readCurationSubmission,
  storeCurationSubmission,
} from './curation-submission';
test('broadcast hashes survive unavailable storage and cannot clear another operation', () => {
  const submitted = {
    postId: 'post-pending',
    accountId: 'account',
    chainId: 91342,
    txHash: `0x${'a'.repeat(64)}` as const,
    action: 'STAKE' as const,
    authorizationId: 'auth',
  };
  storeCurationSubmission(submitted);
  assert.deepEqual(
    readCurationSubmission(submitted.postId, submitted.accountId),
    submitted,
  );
  assert.equal(readCurationSubmission(submitted.postId, 'other-account'), null);
  clearCurationSubmission({ ...submitted, txHash: `0x${'b'.repeat(64)}` });
  assert.deepEqual(
    readCurationSubmission(submitted.postId, submitted.accountId),
    submitted,
  );
  clearCurationSubmission(submitted);
  assert.equal(readCurationSubmission(submitted.postId, submitted.accountId), null);
});

import {
  captureCurationTransaction,
  type CurationSubmission,
  isSafeCurationReceipt,
  replaceCurationSubmission,
} from './curation-submission';
const hash = (letter: string) => `0x${letter.repeat(64)}` as const;
const sender = `0x${'1'.repeat(40)}` as const;
const vault = `0x${'2'.repeat(40)}` as const;
const before: CurationSubmission = {
  postId: 'replacement-post',
  accountId: 'account',
  chainId: 91342,
  txHash: hash('a'),
  action: 'FINALIZE_EXIT',
  transaction: { from: sender, to: vault, data: '0x1234', submittedAtBlock: '100' },
};
const original = {
  hash: before.txHash,
  from: sender,
  to: vault,
  input: '0x1234' as const,
  value: 0n,
  nonce: 7,
};

test('Revenue nonce capture preserves original intent and rejects unrelated transactions', () => {
  const captured = captureCurationTransaction(before, original);
  assert.equal(captured.transaction?.nonce, 7);
  assert.equal(captured.transaction?.submittedAtBlock, '100');
  assert.equal(
    captureCurationTransaction(before, { ...original, hash: hash('b') }),
    before,
  );
  assert.equal(
    captureCurationTransaction(before, { ...original, input: '0x5678' }),
    before,
  );
  assert.equal(captureCurationTransaction(before, { ...original, value: 1n }), before);
  assert.equal(captureCurationTransaction(captured, { ...original, nonce: 8 }), captured);
});
test('Revenue exact repricing follows a new hash while retaining authorization and nonce proof', () => {
  const current = { ...before, action: 'STAKE' as const, authorizationId: 'auth' };
  const next = replaceCurationSubmission(current, original, {
    ...original,
    hash: hash('b'),
  });
  assert.equal(next.txHash, hash('b'));
  assert.equal(next.authorizationId, 'auth');
  assert.equal(next.transaction?.nonce, 7);
  assert.deepEqual(next.previousTxHashes, [hash('a')]);
  storeCurationSubmission(next);
  clearCurationSubmission(current);
  assert.equal(readCurationSubmission(next.postId, next.accountId)?.txHash, next.txHash);
  clearCurationSubmission(next);
});
test('Revenue cancellations and changed calldata retain the original guard and are never reported as the intent', () => {
  for (const replacement of [
    { ...original, hash: hash('b'), to: sender, input: '0x' as const },
    { ...original, hash: hash('b'), input: '0x5678' as const },
    { ...original, hash: hash('b'), value: 1n },
  ]) {
    const next = replaceCurationSubmission(before, original, replacement);
    assert.equal(next.txHash, before.txHash);
    assert.equal(next.replacementTxHash, replacement.hash);
    assert.equal(next.transaction?.nonce, 7);
    assert.equal(replaceCurationSubmission(next, original, replacement), next);
  }
  assert.equal(
    replaceCurationSubmission(before, original, {
      ...original,
      hash: hash('b'),
      nonce: 8,
    }),
    before,
  );
});
test('Revenue stale watchers cannot overwrite a newer speed-up', () => {
  const newer = replaceCurationSubmission(before, original, {
    ...original,
    hash: hash('b'),
  });
  assert.equal(
    replaceCurationSubmission(newer, original, { ...original, hash: hash('c') }),
    newer,
  );
});
test('Revenue receipt requires exact canonical block and safe head, not a confirmation count alone', () => {
  const receipt = { blockNumber: 101n, blockHash: hash('d') };
  assert.equal(
    isSafeCurationReceipt(receipt, { number: 101n, hash: hash('d') }, 101n),
    true,
  );
  assert.equal(
    isSafeCurationReceipt(receipt, { number: 101n, hash: hash('d') }, 100n),
    false,
  );
  assert.equal(
    isSafeCurationReceipt(receipt, { number: 101n, hash: hash('e') }, 200n),
    false,
  );
  assert.equal(
    isSafeCurationReceipt(receipt, { number: 102n, hash: hash('d') }, 200n),
    false,
  );
});
