import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as icons from 'lucide-react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as router from 'react-router';
import ts from 'typescript';

import {
  formatPaywallAmount,
  paywallReaderCopy,
} from '~/components/domain/post/paywall/paywall-reader-copy';
import { PostIcon } from '~/components/icons/post-icon';
import { ServiceProductIcon } from '~/components/icons/service-product-icon';
import { getTimeAgo } from '~/lib/date';
import { formatCount } from '~/lib/numbers/format-count';
import {
  type OutletProduct,
  outletProductKey,
  type OutletSectionProduct,
  type OutletServiceProduct,
} from '~/lib/outlet/outlet.types';
import { paidServicePath } from '~/lib/paid-services/paths';
import { getPaywallPostPath } from '~/lib/posts/paywall-anchor';

import type * as CardModule from './outlet-card';
import { outletCopy } from './outlet-copy';

const dependencies: Record<string, unknown> = {
  'react/jsx-runtime': jsxRuntime,
  'lucide-react': icons,
  'react-router': router,
  '~/components/icons': { PostIcon, ServiceProductIcon },
  '~/lib/date': { getTimeAgo },
  '~/lib/numbers/format-count': { formatCount },
  '~/lib/outlet/outlet.types': { outletProductKey },
  '~/lib/paid-services/paths': { paidServicePath },
  '~/components/domain/post/paywall/paywall-structure-artwork': {
    PaywallStructureArtwork: () => <span data-public-geometry />,
  },
  '~/components/domain/post/paywall/paywall-reader-copy': {
    formatPaywallAmount,
    paywallReaderCopy,
  },
  '~/lib/posts/paywall-anchor': { getPaywallPostPath },
  './outlet-copy': { outletCopy },
  './outlet-favorite-button': {
    OutletFavoriteButton: ({ product }: { product: OutletProduct }) => (
      <button
        type="button"
        aria-label="Add to wishlist"
        aria-pressed={!!product.isFavorite}
      />
    ),
  },
};
const compiled = ts.transpileModule(
  readFileSync(new URL('./outlet-card.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);
const module = { exports: {} as typeof CardModule };
new Function('require', 'module', 'exports', compiled.outputText)(
  (name: string) => {
    assert.ok(name in dependencies, `Unexpected Outlet card dependency: ${name}`);
    return dependencies[name];
  },
  module,
  module.exports,
);
const { OutletCard, OutletSellerServiceCard } = module.exports;
function fixture(): OutletSectionProduct {
  return {
    id: 's1',
    salesCount: 3,
    rankingCount: 2,
    post: { id: 'p1', title: 'Public post title', lang: 'EN', categories: ['crypto'] },
    author: { id: 'u1', handle: 'writer', name: 'Writer', avatarUrl: null },
    publishedAt: '2026-11-11T00:00:00.000Z',
    section: {
      id: 's1',
      key: 'notes',
      title: 'Public section title',
      description: 'Public introduction',
      thumbnailUrl: null,
      preview: null,
      priceDisplay: '12.345678',
      priceAtomic: '12345678000000000000',
      tokenSymbol: 'BOUT',
      network: 'eip155:91342',
      saleEndsAt: null,
      isPurchased: false,
      canRead: false,
      purchasedAt: null,
      status: 'selling',
    },
  };
}
function render(
  product: OutletProduct,
  library = false,
  language = 'en',
  viewerId?: string | null,
) {
  return renderToStaticMarkup(
    <router.MemoryRouter>
      <OutletCard
        product={product}
        library={library}
        language={language}
        viewerId={viewerId}
      />
    </router.MemoryRouter>,
  );
}

function cardLinks(html: string) {
  return html.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? [];
}

test('the card body opens the paid section while the footer icon and title open the post', () => {
  const html = render(fixture());
  assert.equal((html.match(/<article/g) || []).length, 1);
  assert.match(html, /data-list-item-id="section:s1"/);
  const [body, footer] = cardLinks(html);
  assert.match(body, /href="\/posts\/p1#paywall-notes"/);
  assert.match(body, /Public section title/);
  assert.match(footer, /href="\/posts\/p1"/);
  assert.match(footer, /<svg/);
  assert.match(footer, />Public post title<\/span>/);
  assert.match(html, /12\.345678/);
  assert.ok(html.indexOf('12.345678') < html.indexOf('Writer'));
  assert.match(html, /<time dateTime="2026-11-11T00:00:00.000Z"/);
  assert.doesNotMatch(html, /<details|Explore section|Purchase now/);
  assert.equal((html.match(/<a\b/g) || []).length, 2);
});

test('limited stock shows only the number currently available for purchase', () => {
  const product = fixture();
  product.section.inventory = { maxSupply: 3, available: 1, sold: 1 };
  assert.match(render(product, false, 'ko'), /구매 가능 1개/);
  assert.doesNotMatch(render(product, false, 'ko'), /3개 한정/);
  for (const sold of [2, 3]) {
    product.section.inventory = { maxSupply: 3, available: 0, sold };
    assert.match(render(product), /0 available/);
    assert.doesNotMatch(render(product), /All units currently reserved|Sold out/);
  }
  product.section.canRead = true;
  assert.doesNotMatch(render(product), /0 available/);
});

test('favorite controls are outside both card links and keep the exact paid-section target', () => {
  for (const viewerId of ['viewer', null]) {
    const product = { ...fixture(), isFavorite: true };
    const html = render(product, false, 'en', viewerId);
    assert.equal((html.match(/<button\b/g) || []).length, 1);
    assert.match(html, /aria-pressed="true"/);
    assert.match(html, /href="\/posts\/p1#paywall-notes"/);
    for (const link of cardLinks(html)) {
      assert.doesNotMatch(link, /<button\b/);
    }
  }
});
test('two sections from one source remain separate addressable products', () => {
  const one = fixture();
  const two = {
    ...fixture(),
    id: 's2',
    section: { ...one.section, id: 's2', key: 'checklist' },
  };
  assert.match(render(one), /href="\/posts\/p1#paywall-notes"/);
  assert.match(render(two), /href="\/posts\/p1#paywall-checklist"/);
});
test('library reflects purchased, sale-ended and revoked access without claiming read permission', () => {
  const product = fixture();
  Object.assign(product.section, { status: 'ended', isPurchased: true, canRead: true });
  assert.match(render(product, true), /Purchased/);
  assert.match(render(product, true), /Sale ended/);
  product.section.canRead = false;
  assert.match(render(product, true), /Reading access is not currently available/);
});
test('redacted content has no source links or private metadata', () => {
  const product = fixture();
  product.post = null;
  product.author = null;
  Object.assign(product.section, {
    key: '',
    title: null,
    description: null,
    thumbnailUrl: null,
    preview: null,
    priceDisplay: null,
    status: 'unavailable',
    isPurchased: true,
  });
  const html = render(product, true);
  assert.match(html, /This content is no longer available/);
  assert.doesNotMatch(html, /href=|Public introduction|Public post title|0 BOUT/);
});
test('source links choose a complete translation for current language and source fallback otherwise', () => {
  const product = fixture();
  product.post = {
    ...product.post!,
    lang: 'KO',
    localization: { sourceLocale: 'ko', availableLocales: ['ko', 'en'] },
  };
  const translated = render(product, false, 'en');
  assert.match(translated, /href="\/posts\/p1\/en#paywall-notes"/);
  assert.match(translated, /href="\/posts\/p1\/en"/);
  for (const language of ['ko', 'ja']) {
    const original = render(product, false, language);
    assert.match(original, /href="\/posts\/p1#paywall-notes"/);
    assert.match(original, /href="\/posts\/p1"/);
    assert.doesNotMatch(original, /href="\/posts\/p1\/(?:en|ja|ko)/);
  }
});

test('a source post without a title uses its public preview without a redundant prefix', () => {
  const product = fixture();
  product.post!.title = null;
  product.post!.previewText = 'Public source introduction';
  product.section.isPurchased = true;
  product.section.canRead = true;
  for (const library of [false, true]) {
    const html = render(product, library);
    const [body, footer] = cardLinks(html);
    assert.match(body, /href="\/posts\/p1#paywall-notes"/);
    assert.match(footer, /href="\/posts\/p1"/);
    assert.match(footer, />Public source introduction<\/span>/);
    assert.doesNotMatch(html, /Original post/);
  }
});

test('type badge is above the title and outside the thumbnail, with the topic beside it', () => {
  const html = render(fixture());
  assert.match(html, /bg-brand-soft text-brand-text[^>]*><svg[^>]*lucide-lock-keyhole/);
  assert.match(html, /Paid section<\/span><span>Crypto<\/span><\/div><h2/);
  assert.doesNotMatch(html, /absolute top-2.5 left-3/);
});

test('service card shows personal uses and compact sales and keeps private order access for a retired service', () => {
  const product: OutletServiceProduct = {
    id: 's1',
    kind: 'service',
    author: {
      id: 'u1',
      handle: 'seller',
      name: 'Seller',
      avatarUrl: 'https://media.test/seller.webp',
    },
    publishedAt: null,
    salesCount: 2,
    rankingCount: 1,
    service: {
      id: 's1',
      versionId: 'v1',
      planId: 'plan-a',
      title: 'Research service',
      description: 'A custom report',
      thumbnailUrl: 'https://media.test/service-cover.webp',
      priceDisplay: '2.00',
      priceAtomic: '2000000000000000000',
      tokenSymbol: 'BOUT',
      available: true,
      isPurchased: true,
      canUse: true,
      freeTrialCount: 0,
      orderId: 'order-1',
      viewerUsageCount: 3,
      totalSalesCount: 1200,
    },
  };
  const html = render(product);
  assert.match(html, /data-list-item-id="service:s1"/);
  assert.match(html, /href="\/services\/s1\?plan=plan-a"/);
  assert.match(
    html,
    /bg-purple-100 text-purple-700 dark:bg-purple-950\/60 dark:text-purple-300/,
  );
  assert.match(html, /Paid service<\/span><\/div><h2/);
  assert.match(html, /src="https:\/\/media\.test\/service-cover\.webp"/);
  assert.match(html, /src="https:\/\/media\.test\/seller\.webp"/);
  assert.match(html, />Used 3×<\/span>/);
  assert.match(html, /1\.2k sold/);
  assert.doesNotMatch(html, /BOUT \/|Purchased|Ready to use/);
  assert.doesNotMatch(html, /Free trial/);
  product.service.freeTrialCount = 2;
  assert.match(
    render(product, false, 'ko', 'viewer'),
    /유료 서비스<\/span><span[^>]*>무료 체험 2회<\/span>/,
  );
  assert.match(
    render(product, false, 'ko', null),
    /유료 서비스<\/span><span[^>]*>무료 체험 최대 2회<\/span>/,
  );
  const korean = render(product, false, 'ko');
  assert.match(korean, /3회 이용/);
  assert.match(korean, /판매 1\.2천회/);
  product.service.viewerUsageCount = 0;
  assert.match(render(product), /Ready to use/);
  product.service.canUse = false;
  assert.doesNotMatch(render(product), /Used 0|Purchased/);
  assert.doesNotMatch(html, /href="\/posts\/|Paid section|Original post/);
  assert.match(render(product, true), /href="\/outlet\/purchases\/services\/order-1"/);
  product.service.available = false;
  product.service.canUse = false;
  product.service.title = null;
  product.service.description = null;
  product.service.priceDisplay = null;
  assert.match(render(product, true), /href="\/outlet\/purchases\/services\/order-1"/);
  assert.doesNotMatch(
    render(product, true),
    /src="https:\/\/media\.test\/service-cover\.webp"|1\.2k sold|Free trial/,
  );
  product.service.orderId = null;
  assert.doesNotMatch(render(product, true), /href=/);
});

test('a seller card displays a pending service and opens its seller detail page', () => {
  const html = renderToStaticMarkup(
    <router.MemoryRouter>
      <OutletSellerServiceCard
        id="s1"
        href="/services/seller/s1"
        language="ko"
        title="리포트"
        description="서비스 소개"
        thumbnailUrl="https://media.test/seller-cover.webp"
        priceDisplay="0.001"
        tokenSymbol="BOUT"
        statusLabel="검토 중"
      />
    </router.MemoryRouter>,
  );
  assert.match(html, /data-list-item-id="service:s1"/);
  assert.match(html, /href="\/services\/seller\/s1"/);
  assert.match(html, /aria-label="[^"]*리포트[^"]*0\.001 BOUT[^"]*검토 중"/);
  assert.match(html, /src="https:\/\/media\.test\/seller-cover\.webp"/);
  assert.match(html, /서비스 소개/);
  assert.equal((html.match(/<a\b/g) || []).length, 1);
  assert.doesNotMatch(html, /<button\b/);
});
