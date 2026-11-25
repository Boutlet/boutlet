import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';
import type { PurchaseDto } from '~/lib/outlet/purchases';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith('.css'))
      return { url: 'data:text/javascript,export default {}', shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
const { PurchaseReceipt } = await import('./purchase-detail');
const receipt: PurchaseDto = {
  id: 'order-1',
  kind: 'services',
  paidAt: '2026-11-25T05:32:00Z',
  createdAt: '2026-11-25T05:31:00Z',
  title: { ko: '시장 분석' },
  sellerName: 'Nodiel',
  status: 'PAID',
  priceAtomic: '1000000000000000',
  tokenSymbol: 'BOUT',
  tokenDecimals: 18,
  chainId: 91342,
  network: 'giwa-sepolia',
  payerAddress: '0x' + '2'.repeat(40),
  txHash: '0x' + '1'.repeat(64),
  escrow: {
    status: 'RESULT_READY',
    releasedAtomic: '0',
    refundedAtomic: '0',
    refundRequestUntil: '2099-01-01T00:00:00Z',
    checkedAt: '2026-11-25T05:33:00Z',
  },
  refundEligibility: {
    allowed: true,
    reason: 'AVAILABLE',
    deadline: '2099-01-01T00:00:00Z',
  },
};
const render = (p: PurchaseDto) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <UiLocaleProvider language="ko">
        <PurchaseReceipt purchase={p} language="ko" onRefund={() => {}} />
      </UiLocaleProvider>
    </MemoryRouter>,
  );
test('common receipt renders shortened explorer transaction and full-hash copy action', () => {
  const html = render(receipt);
  assert.match(html, /<dt[^>]*>네트워크<\/dt>/);
  assert.match(html, /<dt[^>]*>트랜잭션<\/dt>/);
  assert.match(html, /href="https:\/\/sepolia-explorer.giwa.io\/tx\/0x1{64}"/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /0x11111111…11111111/);
  assert.match(html, /aria-label="트랜잭션 해시 복사"/);
  assert.doesNotMatch(html, /결제 네트워크|결제 트랜잭션|워크스페이스|결과물 열기/);
});
test('section receipt has no refund application or escrow area', () => {
  const html = render({
    ...receipt,
    kind: 'sections',
    escrow: null,
    refundEligibility: null,
  });
  assert.match(html, /유료 구간/);
  assert.doesNotMatch(html, /환불 신청|결제금 보관 상태/);
});
test('settled and expired receipts cannot open a refund application', () => {
  const settled = render({
    ...receipt,
    escrow: { ...receipt.escrow!, releasedAtomic: receipt.priceAtomic },
    refundEligibility: { allowed: false, reason: 'SETTLED', deadline: null },
  });
  assert.match(settled, /판매자 정산 완료/);
  assert.match(
    settled,
    /<button[^>]*disabled[^>]*>[\s\S]*?환불 신청 불가<\/span><\/button>/,
  );
  const expired = render({
    ...receipt,
    refundEligibility: {
      allowed: true,
      reason: 'AVAILABLE',
      deadline: '2000-01-01T00:00:00Z',
    },
  });
  assert.match(expired, /환불 신청 기한이 지났어요/);
  assert.match(
    expired,
    /<button[^>]*disabled[^>]*>[\s\S]*?환불 신청 불가<\/span><\/button>/,
  );
});
