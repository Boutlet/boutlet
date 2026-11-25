import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  purchaseAmount,
  purchaseCopy,
  type PurchaseDelivery,
  type PurchaseDto,
  purchaseGroups,
  purchasePath,
  purchasePollInterval,
  purchaseTransactionHref,
  refundButtonLabel,
  shortenPaymentHash,
} from './purchases';

const receipt: PurchaseDto = {
  id: 'same-id',
  kind: 'services',
  paidAt: '2026-10-31T15:01:00.000Z',
  createdAt: '2026-10-31T15:00:00.000Z',
  title: { ko: '리포트' },
  sellerName: 'Nodiel',
  status: 'PAID',
  priceAtomic: '1000000000000000',
  tokenSymbol: 'BOUT',
  tokenDecimals: 18,
  chainId: 91342,
  network: 'eip155:91342',
  payerAddress: '0x123',
  txHash: '0x' + '1'.repeat(64),
  refundEligibility: { allowed: true, reason: 'AVAILABLE', deadline: null },
};

test('purchase kinds retain distinct detail paths when identifiers match', () => {
  assert.equal(purchasePath(receipt), '/outlet/purchases/services/same-id');
  assert.equal(
    purchasePath({ ...receipt, kind: 'sections' }),
    '/outlet/purchases/sections/same-id',
  );
});
test('month grouping follows payment time in the viewer timezone and preserves server order', () => {
  const older = { ...receipt, id: 'older', paidAt: '2026-10-31T14:59:00.000Z' };
  const groups = purchaseGroups([receipt, older], 'ko', 'Asia/Seoul');
  assert.deepEqual(
    groups.map(([month, rows]) => [month, rows.map((x) => x.id)]),
    [
      ['2026년 11월', ['same-id']],
      ['2026년 10월', ['older']],
    ],
  );
  assert.equal(purchaseGroups([receipt, older], 'en', 'UTC').length, 1);
});
test('receipt amount retains all atomic precision', () => {
  assert.equal(purchaseAmount(receipt), '0.001');
  assert.equal(
    purchaseAmount({ ...receipt, priceAtomic: '9007199254740993123456789012345678' }),
    '9,007,199,254,740,993.123456789012345678',
  );
});
test('transaction explorer is selected from the actual chain and full hash', () => {
  assert.equal(
    purchaseTransactionHref(receipt),
    'https://sepolia-explorer.giwa.io/tx/' + receipt.txHash,
  );
  assert.equal(
    purchaseTransactionHref({ ...receipt, chainId: 8453 }),
    'https://basescan.org/tx/' + receipt.txHash,
  );
  assert.equal(
    purchaseTransactionHref({
      ...receipt,
      chainId: null,
      network: 'untrusted',
      txHash: 'javascript:alert(1)',
    }),
    null,
  );
  assert.equal(shortenPaymentHash(receipt.txHash!), '0x11111111…11111111');
});
test('refund review and reconciliation use distinct disabled labels and polling', () => {
  assert.equal(refundButtonLabel(receipt, 'ko'), '환불 신청');
  const checking = {
    ...receipt,
    refundEligibility: {
      allowed: false,
      reason: 'STATE_CHECK_REQUIRED' as const,
      deadline: null,
    },
  };
  assert.equal(refundButtonLabel(checking, 'ko'), '정산 상태 확인 중');
  assert.equal(purchasePollInterval(checking), 5000);
  const settled = {
    ...receipt,
    refundEligibility: { allowed: false, reason: 'SETTLED' as const, deadline: null },
  };
  assert.equal(refundButtonLabel(settled, 'ko'), '환불 신청 불가');
  assert.equal(purchasePollInterval(settled), false);
  assert.equal(purchaseCopy('ja').transaction, 'トランザクション');
  assert.equal(purchaseCopy('ko').network, '네트워크');
});

test('delivery stays live independently of escrow until the result is available', () => {
  const delivery: PurchaseDelivery = {
    status: 'WORKING',
    workspaceId: 'workspace',
    resultId: null,
    resultTitle: null,
    deadlineAt: '2026-11-01T15:01:00.000Z',
    progressUpdatedAt: null,
    publishedAt: null,
    finalizing: false,
  };
  const settled: PurchaseDto = {
    ...receipt,
    refundEligibility: { allowed: false, reason: 'SETTLED', deadline: null },
    delivery,
  };
  assert.equal(purchasePollInterval(settled), 5000);
  assert.equal(
    purchasePollInterval({
      ...settled,
      delivery: { ...delivery, status: 'PUBLISHED', finalizing: true },
    }),
    5000,
  );
  for (const status of ['PUBLISHED', 'FAILED', 'EXPIRED', 'UNAVAILABLE'] as const) {
    assert.equal(
      purchasePollInterval({ ...settled, delivery: { ...delivery, status } }),
      false,
    );
  }
});
