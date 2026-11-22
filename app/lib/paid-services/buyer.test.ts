import assert from 'node:assert/strict';
import test from 'node:test';

import { canRequestRefund, orderLabel, orderPrice, runLabel } from './buyer';
import type { OrderDto } from './types';

const order: OrderDto = {
  id: 'order',
  serviceId: 'service',
  serviceVersionId: 'v1',
  planId: 'plan',
  status: 'FUNDED',
  priceAtomic: '100',
  chainId: 91342,
  tokenAddress: '0x01',
  escrowAddress: '0x02',
  payerAddress: null,
  refundWindowSeconds: 604800,
  createdAt: '2026-11-21T00:00:00Z',
  entitlementId: 'entitlement',
  escrow: {
    status: 'RESULT_READY',
    refundRequestUntil: '2026-11-28T00:00:00Z',
    releaseEligibleAt: null,
    releasedAtomic: '0',
    refundedAtomic: '0',
    holdStatus: 'NONE',
  },
};

test('order prices use the selected asset and preserve historical BOUT amounts', () => {
  assert.equal(orderPrice({ ...order, priceAtomic: '1000000000000000000' }), '1 BOUT');
  assert.equal(
    orderPrice({
      ...order,
      priceAtomic: '1250000',
      tokenDecimals: 6,
      tokenSymbol: 'TEST',
    }),
    '1.25 TEST',
  );
});

test('a funded order reflects refund review, confirmed refund or settlement distinctly', () => {
  assert.equal(orderLabel(order, 'ko'), '결제 완료');
  for (const [values, label] of [
    [{ holdStatus: 'REQUESTED' }, '환불 검토 중'],
    [{ refundedAtomic: '25', releasedAtomic: '75', status: 'CLOSED' }, '일부 환불'],
    [{ refundedAtomic: '100', status: 'CLOSED' }, '환불 완료'],
    [{ releasedAtomic: '100', status: 'CLOSED' }, '정산 완료'],
  ] as const) {
    const updated = { ...order, escrow: { ...order.escrow!, ...values } };
    assert.equal(orderLabel(updated, 'ko'), label);
    assert.equal(canRequestRefund(updated, Date.parse(order.createdAt)), false);
  }
});
test('a refund request is offered only within the funded and unheld escrow window', () => {
  const at = Date.parse(order.escrow!.refundRequestUntil!);
  assert.equal(canRequestRefund(order, at), true);
  assert.equal(canRequestRefund(order, at + 1), false);
  assert.equal(canRequestRefund({ ...order, escrow: null }, at), false);
  assert.equal(canRequestRefund({ ...order, status: 'OPEN' }, at), false);
});
test('buyer-facing labels distinguish confirming payments from running services', () => {
  assert.equal(
    orderLabel({ ...order, status: 'PAYMENT_PENDING', escrow: null }, 'en'),
    'Confirming payment',
  );
  assert.equal(runLabel('VALIDATING', 'ja'), '結果確認中');
  assert.equal(runLabel('CANCELED', 'ko'), '취소됨');
});
