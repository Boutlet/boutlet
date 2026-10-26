import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { DraftBundlePaywall } from '~/lib/api/posts/types/post.types';
import { UiLocaleProvider } from '~/lib/i18n';

import { PaywallAccessHeader } from './post-paywall-access';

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
