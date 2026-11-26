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
const { PurchaseReceipt, PurchaseRequestDetails } = await import('./purchase-detail');
const receipt: PurchaseDto = {
  id: 'order-1',
  kind: 'services',
  paidAt: '2026-11-25T05:32:00Z',
  createdAt: '2026-11-25T05:31:00Z',
  title: { ko: '시장 분석' },
  sellerName: 'Nodiel',
  requestSymbol: 'BTC',
  product: { serviceId: 'market-insight' },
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
test('receipt links to the service and displays copy actions for abbreviated wallet and transaction values', () => {
  const html = render(receipt);
  assert.match(html, /<dt[^>]*>결제 아이디<\/dt>/);
  assert.match(html, /<dt[^>]*>네트워크<\/dt>/);
  assert.match(html, /href="\/services\/market-insight"/);
  assert.match(html, /서비스로 이동/);
  assert.doesNotMatch(html, /시장 분석 · BTC/);
  assert.match(html, /0x22222222…22222222/);
  assert.match(html, /aria-label="지갑 주소 복사"/);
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
    product: { postId: 'post-1', paywallKey: 'section-a' },
    escrow: null,
    refundEligibility: null,
  });
  assert.match(html, /유료 구간/);
  assert.match(html, /href="\/posts\/post-1#paywall-section-a"/);
  assert.doesNotMatch(html, /환불 신청|결제금 보관 상태/);
});

test('request details preserve zero, false and the original value text', () => {
  const html = renderToStaticMarkup(
    <PurchaseRequestDetails
      language="ko"
      fields={[
        { key: 'quantity', label: '수량', value: 0 },
        { key: 'includeChart', label: '차트 포함', value: false },
        { key: 'notes', label: '추가 요청', value: '첫 줄\n<두 번째 줄>' },
      ]}
    />,
  );
  assert.match(html, /요청 사항/);
  assert.match(html, /<dt[^>]*>수량<\/dt><dd[^>]*>0<\/dd>/);
  assert.match(html, /<dt[^>]*>차트 포함<\/dt><dd[^>]*>false<\/dd>/);
  assert.match(html, /첫 줄\n&lt;두 번째 줄&gt;/);
});
test('receipt field labels prefer the selected translation and preserve the submitted values', () => {
  const html = renderToStaticMarkup(
    <PurchaseRequestDetails
      language="ja-JP"
      fields={[
        {
          key: 'notes',
          label: '추가 요청',
          labelTranslations: { ja: '追加リクエスト' },
          value: '한국어로 작성해 주세요.',
        },
        { key: 'symbol', label: '종목', value: 'ETH' },
      ]}
    />,
  );
  assert.match(html, /追加リクエスト/);
  assert.match(html, /한국어로 작성해 주세요/);
  assert.match(html, /종목/);
  assert.doesNotMatch(html, /추가 요청/);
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
