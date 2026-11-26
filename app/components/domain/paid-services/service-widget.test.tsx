import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';
import type { ServiceDto } from '~/lib/paid-services/types';

import { PaidServiceBanner, PaidServiceWidget } from './service-widget';

const service: ServiceDto = {
  id: 'report',
  slug: 'report',
  versionId: 'v1',
  currentVersionId: 'v1',
  sellerId: 'seller',
  sellerName: 'Nodiel',
  status: 'APPROVED',
  visibility: 'PUBLIC',
  embedPolicy: 'PUBLIC',
  title: { en: 'Crypto report', ko: '시장 리포트' },
  description: { ko: '서비스 소개' },
  thumbnail: { fileId: 'cover', url: 'https://example.com/cover.jpg' },
  inputSchema: {},
  plans: [
    {
      id: 'basic',
      kind: 'PER_RUN',
      priceAtomic: '1000000000000000',
      tokenDecimals: 18,
      tokenSymbol: 'BOUT',
      chainId: 1,
      tokenAddress: 'token',
      refundWindowSeconds: 0,
      includedUnits: '1',
      enabled: true,
    },
  ],
  trial: {
    enabled: true,
    perAccountLifetimeSuccessLimit: 3,
    globalServiceDailySuccessLimit: 10,
  },
  retention: { mode: 'INDEFINITE', accessUntil: null, retentionUntil: null },
  createdAt: '',
  updatedAt: '',
};
const viewerUsage = { trialRemaining: 1, paidRemaining: '0', entitlementId: null };

function render(
  mode: 'post' | 'preview',
  overrides: Partial<ServiceDto> = {},
  language = 'ko-KR',
) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <UiLocaleProvider language={language}>
        <PaidServiceBanner
          mode={mode}
          planId="basic"
          service={{ ...service, ...overrides }}
        />
      </UiLocaleProvider>
    </MemoryRouter>,
  );
}

test('one service link covers the localized banner, its image, and its CTA in a published post', () => {
  const html = render('post', { viewerUsage });
  assert.equal((html.match(/<a\b/g) ?? []).length, 1);
  assert.match(
    html,
    /<a [^>]*href="\/services\/report\?plan=basic"[^>]*>[\s\S]*cover\.jpg[\s\S]*시장 리포트[\s\S]*Nodiel[\s\S]*서비스 소개[\s\S]*0\.001[\s\S]*BOUT[\s\S]*서비스 보기[\s\S]*<\/a>/,
  );
  assert.match(html, /무료 체험 1회/);
});
test('the editor banner resolves generated title and description in the chosen language with a source-language fallback', () => {
  const description = { ko: '서비스 소개', en: 'Market analysis' };
  const localized = {
    description,
    i18n: { title: service.title, description, sourceLocale: 'ko' as const },
  };
  const english = render('preview', localized, 'en-US');
  assert.match(english, /Crypto report/);
  assert.match(english, /Market analysis/);
  assert.doesNotMatch(english, /시장 리포트|서비스 소개/);
  const japanese = render('preview', localized, 'ja');
  assert.match(japanese, /시장 리포트/);
  assert.match(japanese, /서비스 소개/);
});

test('editor previews are inert and use the service allowance, including for authors who used their trial', () => {
  const html = render('preview', { viewerUsage: { ...viewerUsage, trialRemaining: 0 } });
  assert.doesNotMatch(html, /<a\b|<button\b/);
  assert.match(html, /무료 체험 최대 3회/);
});
test('anonymous posts advertise the maximum while an exhausted viewer and a disabled trial get no badge', () => {
  assert.match(render('post'), /무료 체험 최대 3회/);
  const withoutTrial = render('post', {
    thumbnail: null,
    viewerUsage: { ...viewerUsage, trialRemaining: 0 },
  });
  assert.doesNotMatch(withoutTrial, /무료 체험|<img\b/);
  assert.doesNotMatch(
    render('post', { trial: { ...service.trial, enabled: false }, viewerUsage }),
    /무료 체험/,
  );
});

test('the pending widget reserves the same responsive height as a resolved banner', () => {
  const router = createMemoryRouter([
    {
      id: 'root',
      path: '/',
      element: (
        <UiLocaleProvider language="ko-KR">
          <PaidServiceWidget serviceId={service.id} planId="basic" measurement />
        </UiLocaleProvider>
      ),
    },
  ]);
  const loading = renderToStaticMarkup(<RouterProvider router={router} />);
  const layoutHeights = (html: string) =>
    [...html.matchAll(/class="([^"]*)"/g)]
      .find(([, className]) => className.includes('rounded-[inherit]'))?.[1]
      .split(' ')
      .filter((className) => /(?:^|:)h-/.test(className));

  assert.match(loading, /aria-busy="true"/);
  assert.match(loading, /bui-skeleton-shimmer/);
  assert.doesNotMatch(loading, /<a\b/);
  const reservedHeights = layoutHeights(loading);
  assert.ok(reservedHeights && reservedHeights.length > 1);
  assert.deepEqual(layoutHeights(render('post')), reservedHeights);
  assert.deepEqual(
    layoutHeights(render('post', { thumbnail: null, sellerName: '', description: {} })),
    reservedHeights,
  );
});
