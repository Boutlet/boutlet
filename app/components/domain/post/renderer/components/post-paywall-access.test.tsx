import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type {
  BundlePaywallAccess,
  DraftBundlePaywall,
} from '~/lib/api/posts/types/post.types';
import { UiLocaleProvider } from '~/lib/i18n';

import { getPaywallAccessView } from './paywall-access-model';
import { PaywallAccessDetails, PaywallAccessHeader } from './post-paywall-access';

const bundle = (grantType: string, purchase: unknown = null) =>
  ({
    accesses: [{ grantType, isActive: true, revokedAt: null, expiresAt: null, purchase }],
    options: [],
    purchaseCount: 0,
  }) as DraftBundlePaywall;
function render(paywall?: DraftBundlePaywall, preview = false) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <PaywallAccessHeader paywall={paywall} preview={preview} />
    </UiLocaleProvider>,
  );
}

test('author and purchased headers expose a named explicit button', () => {
  const author = render(bundle('AUTHOR'));
  assert.match(author, /유료 구간 · 내 콘텐츠/);
  assert.match(author, /<button[^>]*>판매 정보<\/button>/);
  const buyer = render(bundle('PURCHASE', { createdAt: '2026-10-26', txHash: null }));
  assert.match(buyer, /구매 완료/);
  assert.match(buyer, /<button[^>]*>구매 내역<\/button>/);
});

test('granted/public/preview modes never imply a fabricated transaction', () => {
  const gifted = render(bundle('GIFT'));
  assert.match(gifted, /이용 가능/);
  assert.doesNotMatch(gifted, /구매 내역|<button/);
  const preview = render(undefined, true);
  assert.match(preview, /구매 완료/);
  assert.doesNotMatch(preview, /구매 내역|<button/);
  const published = render({
    ...bundle('GIFT'),
    accesses: [],
    freeUnlockEnabled: true,
    freeUnlockAt: '2020-01-01',
  });
  assert.match(published, /공개된 구간/);
  assert.doesNotMatch(published, /<button/);
});

function renderReceipt(txHash: string | null, network = 'base') {
  const purchase = {
    network,
    txHash,
    createdAt: '2026-10-26T01:00:00Z',
    tokenSymbol: 'USDC',
    priceDisplay: '1.12',
  } as NonNullable<BundlePaywallAccess['purchase']>;
  const paywall = bundle('PURCHASE', purchase);
  return renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <PaywallAccessDetails paywall={paywall} access={getPaywallAccessView(paywall)} />
    </UiLocaleProvider>,
  );
}

test('receipt hash opens the full explorer transaction and exposes an adjacent copy control', () => {
  const txHash = `0x${'1234567890abcdef'.repeat(4)}`;
  const markup = renderReceipt(txHash);
  assert.match(markup, /<dt[^>]*>트랜잭션<\/dt>/);
  assert.match(markup, new RegExp(`href="https://basescan.org/tx/${txHash}"`));
  assert.match(markup, /target="_blank" rel="noreferrer noopener"/);
  assert.match(markup, /0x12345678…90abcdef<\/a>/);
  assert.match(markup, new RegExp(`aria-label="트랜잭션 확인: ${txHash}"`));
  assert.match(markup, /<button[^>]*aria-label="트랜잭션 해시 복사"/);
  assert.doesNotMatch(markup, />거래(?: 확인| 해시 복사)?</);
  // The text actions move into the hash row instead of duplicating a footer.
  assert.doesNotMatch(markup, />트랜잭션 확인<|>트랜잭션 해시 복사<\/button>/);
});

test('unknown explorers retain the hash and copy action without a fabricated link', () => {
  const markup = renderReceipt('0x1234', 'unknown-network');
  assert.match(markup, />0x1234<\/span>/);
  assert.match(markup, /aria-label="트랜잭션 해시 복사"/);
  assert.doesNotMatch(markup, /<a\b/);
});

test('receipts without a transaction hash do not render transaction actions', () => {
  const markup = renderReceipt(null);
  assert.doesNotMatch(markup, /트랜잭션|<a\b|<button\b/);
  assert.match(markup, /1.12/);
});
