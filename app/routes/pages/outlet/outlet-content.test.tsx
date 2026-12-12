import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as icons from 'lucide-react';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as router from 'react-router';
import ts from 'typescript';

import { ServiceWorkspaceNav } from '~/components/domain/paid-services/workspace-nav';
import * as button from '~/components/ui/primitives/button';
import * as checkbox from '~/components/ui/primitives/checkbox';
import * as input from '~/components/ui/primitives/input';
import * as popover from '~/components/ui/primitives/popover';
import * as tabs from '~/components/ui/primitives/tabs';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';
import type { OutletLoaderData } from '~/lib/outlet/outlet.types';
import { outletQueryParams } from '~/lib/outlet/outlet-query';

import type * as ContentModule from './outlet-content';
import { outletCopy } from './outlet-copy';
import { OutletTopicFilter } from './outlet-topic-filter';

// Keep the real router and BUI controls; isolate card artwork and login side effects.
const dependencies: Record<string, unknown> = {
  'react/jsx-runtime': jsxRuntime,
  react: React,
  'lucide-react': icons,
  'react-router': router,
  '~/components/domain/paid-services/workspace-nav': { ServiceWorkspaceNav },
  '~/components/icons': {
    HeartIcon: (props: React.SVGProps<SVGSVGElement>) => (
      <svg {...props} data-heart-icon />
    ),
  },
  '~/components/ui/primitives/button': button,
  '~/components/ui/primitives/checkbox': checkbox,
  '~/components/ui/primitives/input': input,
  '~/components/ui/primitives/popover': popover,
  '~/components/ui/primitives/tabs': tabs,
  '~/lib/i18n/site-path': { getLocalizedSitePath },
  '~/lib/outlet/outlet-query': { outletQueryParams },
  '~/stores/use-login-dialog-store': { openLoginDialog: () => undefined },
  './outlet-product-list': {
    OutletProductList: ({ favorites }: { favorites?: boolean }) => (
      <div data-product-list data-favorites={favorites} />
    ),
  },
  './outlet-copy': { outletCopy },
  './outlet-topic-filter': { OutletTopicFilter },
};
const compiled = ts.transpileModule(
  readFileSync(new URL('./outlet-content.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);
const module = { exports: {} as typeof ContentModule };
new Function('require', 'module', 'exports', compiled.outputText)(
  (name: string) => {
    assert.ok(name in dependencies, `Unexpected Outlet dependency: ${name}`);
    return dependencies[name];
  },
  module,
  module.exports,
);
const { OutletContent } = module.exports;

function fixture(): OutletLoaderData {
  return {
    scope: { viewerId: 'viewer', language: 'ko' },
    filters: {
      q: 'research',
      category: 'crypto',
      maxPrice: '',
      sort: 'price-asc',
      hideOwned: true,
    },
    listing: { items: [], cursor: 'next-cursor' },
  };
}
function render(data = fixture(), library = false, favorites = false) {
  const path = favorites ? '/outlet/favorites' : library ? '/outlet/library' : '/outlet';
  const app = router.createMemoryRouter(
    [
      {
        path: '*',
        element: <OutletContent data={data} library={library} favorites={favorites} />,
      },
    ],
    { initialEntries: [`${path}?cursor=previous-cursor`] },
  );
  try {
    return renderToStaticMarkup(<router.RouterProvider router={app} />);
  } finally {
    app.dispose();
  }
}

test('Outlet uses neutral BUI route tabs and one topic filter without a price-range control', () => {
  const html = render();
  assert.match(html, /data-slot="tabs"[^>]*data-appearance="underline"/);
  assert.match(html, /role="tab"[^>]*href="\/outlet"|href="\/outlet"[^>]*role="tab"/);
  assert.match(html, /href="\/outlet\/library"/);
  assert.match(html, /href="\/outlet\/favorites"/);
  assert.ok(html.indexOf('href="/outlet"') < html.indexOf('href="/outlet/favorites"'));
  assert.ok(
    html.indexOf('href="/outlet/favorites"') < html.indexOf('href="/outlet/library"'),
  );
  assert.doesNotMatch(html, /href="\/(?:en|ja|ko)\/outlet/);
  assert.match(html, /data-slot="checkbox"/);
  assert.match(html, /aria-checked="true"/);
  assert.match(html, /구매한 유료 구간 제외/);
  assert.equal((html.match(/data-slot="popover-trigger"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /data-slot="select-trigger"/);
  assert.doesNotMatch(html, /가격 범위|BOUT 이하|name="maxPrice"/);
  assert.match(html, /낮은 가격 순/);
  assert.match(html, /role="tabpanel"/);
});

test('ranking explains service priority only in mixed catalogs', () => {
  for (const language of ['ko', 'en', 'ja']) {
    const data = fixture();
    data.scope = { viewerId: null, language, servicesEnabled: true };
    const copy = outletCopy(language);
    const singleTypeHint = `title="${copy.rankHint}"`;
    assert.ok(render(data).includes(singleTypeHint));
    data.filters.category = 'all';
    const mixed = render(data);
    assert.ok(mixed.includes(`title="${copy.mixedRankHint}"`));
    assert.ok(mixed.includes(`title="${copy.salesHint}"`));
    for (const type of ['section', 'service'] as const) {
      data.filters.type = type;
      assert.ok(render(data).includes(singleTypeHint));
    }
    data.filters.type = 'all';
    data.scope.servicesEnabled = false;
    assert.ok(render(data).includes(singleTypeHint));
  }
});

test('the purchase filter appears only in catalogs that include paid sections', () => {
  const data = fixture();
  data.scope.servicesEnabled = true;
  data.filters.category = 'all';
  for (const type of ['all', 'section', 'service'] as const) {
    data.filters.type = type;
    const html = render(data);
    if (type === 'service') {
      assert.doesNotMatch(html, /data-slot="checkbox"|구매한 유료 구간 제외/);
    } else {
      assert.match(html, /data-slot="checkbox"/);
      assert.match(html, /구매한 유료 구간 제외/);
    }
  }
});

test('favorites retain search and topic controls without catalog sorting or purchase filters', () => {
  const html = render(fixture(), false, true);
  assert.match(html, /action="\/outlet\/favorites"/);
  assert.match(html, /role="search"/);
  assert.match(html, /data-slot="popover-trigger"/);
  assert.match(html, /data-favorites="true"/);
  assert.match(
    html,
    /aria-selected="true"[^>]*href="\/outlet\/favorites"|href="\/outlet\/favorites"[^>]*aria-selected="true"/,
  );
  assert.doesNotMatch(html, /랭킹 순|판매량 순|낮은 가격 순|data-slot="checkbox"/);
});

test('anonymous favorites keep their tab selected and offer login in every supported language', () => {
  for (const language of ['ko', 'en', 'ja']) {
    const data = fixture();
    data.scope = { viewerId: null, language };
    const html = render(data, false, true);
    assert.ok(html.includes(outletCopy(language).favoritesLoginMessage));
    assert.ok(html.includes(outletCopy(language).favorites));
    assert.match(html, /data-heart-icon/);
    assert.doesNotMatch(html, /lucide-star/);
    assert.match(
      html,
      /aria-selected="true"[^>]*href="\/outlet\/favorites"|href="\/outlet\/favorites"[^>]*aria-selected="true"/,
    );
    assert.doesNotMatch(html, /role="search"|data-product-list|data-slot="checkbox"/);
  }
});

test('integrated search and filters keep the selected filters without resubmitting the previous cursor', () => {
  const html = render();
  const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/)?.[0];
  assert.ok(form);
  assert.match(form, /method="get"/);
  assert.match(form, /action="\/outlet"/);
  assert.match(form, /aria-label="검색어 지우기"/);
  const afterForm = html.slice(html.indexOf('</form>') + '</form>'.length);
  assert.match(afterForm, /role="status"><span[^>]*>“research”<\/span> 검색 결과<\/p>/);
  assert.match(afterForm, /초기화<\/span><\/button>/);
  for (const [name, value] of [
    ['category', 'crypto'],
    ['sort', 'price-asc'],
    ['hideOwned', 'true'],
  ]) {
    assert.match(form, new RegExp(`name="${name}" value="${value}"`));
  }
  assert.doesNotMatch(form, /name="cursor"/);
  assert.match(html, /찾고 싶은 콘텐츠 상품을 검색해보세요/);
  assert.doesNotMatch(html, /이 페이지의 포스트|다음 페이지|관심 있는 콘텐츠를 찾고/);
  assert.match(html, /랭킹 순/);
  assert.match(html, /판매량 순/);
  assert.match(html, /data-product-list/);
});

test('Outlet shows search results and reset only for an applied keyword', () => {
  const data = fixture();
  data.filters.q = '';
  const html = render(data);
  assert.match(html, /role="search"/);
  assert.doesNotMatch(html, /검색 결과|검색어 지우기/);
});

test('anonymous library retains the selected library tab and shows login without purchase filters', () => {
  const data = fixture();
  data.scope.viewerId = null;
  const html = render(data, true);
  assert.match(html, /구매한 콘텐츠를 보려면 로그인해 주세요/);
  assert.match(
    html,
    /aria-selected="true"[^>]*href="\/outlet\/library"|href="\/outlet\/library"[^>]*aria-selected="true"/,
  );
  assert.doesNotMatch(
    html,
    /data-slot="checkbox"|data-slot="select-trigger"|role="search"/,
  );
});

test('enabled catalog shows localized service shortcuts between the banner and search, gated for signed-out users', () => {
  const data = fixture();
  for (const language of ['ko', 'en', 'ja']) {
    data.scope = { language, viewerId: 'viewer', servicesEnabled: true };
    const copy = outletCopy(language);
    const html = render(data);
    assert.ok(html.indexOf(copy.testnet) < html.indexOf('href="/outlet/purchases"'));
    assert.ok(html.indexOf('href="/services/seller"') < html.indexOf('role="search"'));
    for (const [label, path] of [
      [copy.serviceOrders, '/outlet/purchases'],
      [copy.myResults, '/services/results'],
      [copy.sellerCenter, '/services/seller'],
    ]) {
      assert.ok(html.includes(label.replaceAll('&', '&amp;')));
      assert.ok(html.includes(`href="${path}"`));
    }
    data.scope.viewerId = null;
    const guest = render(data);
    assert.ok(guest.includes(copy.serviceOrders.replaceAll('&', '&amp;')));
    assert.doesNotMatch(guest, /href="(?:\/services\/|\/outlet\/purchases)/);
  }
  data.scope.servicesEnabled = false;
  assert.doesNotMatch(render(data), /href="\/services\/|サービスメニュー/);
});

test('both active filters are removable and survive search in each Outlet tab', () => {
  const data = fixture();
  data.scope.servicesEnabled = true;
  data.filters.type = 'service';
  for (const view of ['all', 'favorites', 'library']) {
    const html = render(data, view === 'library', view === 'favorites');
    assert.match(html, /name="type" value="service"/);
    assert.match(html, /유료 서비스 필터 해제/);
    assert.match(html, /크립토 필터 해제/);
    assert.match(html, /필터: 유료 서비스, 크립토/);
  }
});
