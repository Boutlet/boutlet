import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { parseActivityQuery } from '~/lib/activity/queries';
import type { ActivityPageData, ActivityQuery } from '~/lib/activity/types';

const { outputText } = ts.transpileModule(
  readFileSync(new URL('./activity.tsx', import.meta.url), 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
);

function fixture({
  viewer = 'viewer' as string | null,
  language = 'en',
  search = '?season=season-0&status=reviewing&page=4',
  pendingSearch,
  errorStatus,
  dataGeneration,
}: {
  viewer?: string | null;
  language?: string;
  search?: string;
  pendingSearch?: string;
  errorStatus?: number;
  dataGeneration?: number;
} = {}) {
  const effects: Array<() => void> = [];
  let revalidations = 0;
  let seeds = 0;
  let reloads = 0;
  const client = {};
  let nextSearch: URLSearchParams | null = null;
  let change: ((query: Partial<ActivityQuery>) => void) | undefined;
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: {
      useEffect: (effect: () => void) => effects.push(effect),
      useState: (initialize: () => number) => [initialize()],
    },
    '@tanstack/react-query': { useQueryClient: () => client },
    '~/lib/activity/activity-cache': {
      consumeActivityReload: () => false,
      forceActivityReload: () => reloads++,
      loadCachedActivity: () => {},
      seedActivityCache: () => seeds++,
    },
    '~/lib/activity/queries': { parseActivityQuery },
    '~/lib/lists/list-session': {
      getListSession: () => ({ generation: 1 }),
      isListGenerationCurrent: (_client: unknown, generation: number) => generation === 1,
    },
    '~/lib/query-client': { getQueryClient: () => client },
    'react-router': {
      useRouteError: () => ({ status: errorStatus }),
      isRouteErrorResponse: (error: { status?: number }) => !!error.status,
      useNavigation: () => ({
        state: pendingSearch ? 'loading' : 'idle',
        location: pendingSearch ? { search: pendingSearch } : undefined,
      }),
      useRevalidator: () => ({
        state: 'idle',
        revalidate: () => revalidations++,
      }),
      useSearchParams: () => [
        new URLSearchParams(search),
        (params: URLSearchParams) => {
          nextSearch = params;
        },
      ],
    },
    '~/.server/controllers/activity/activity.controller': { activityLoader: () => {} },
    '~/components/page-seo': { PageSeo: () => null, pageSeoRouteHandle: {} },
    '~/hooks/use-root-loader-data': {
      default: () => ({ user: viewer ? { id: viewer } : null, lang: language }),
    },
    '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
    './activity-content': {
      ActivityContent: ({ onQueryChange }: { onQueryChange: typeof change }) => {
        change = onQueryChange;
        return <div>PRIVATE CONTRIBUTION AND REWARD</div>;
      },
      ActivitySkeleton: () => <div>LOADING</div>,
      ActivityLogin: () => <div>LOG IN</div>,
      ActivityError: () => <div>ERROR</div>,
    },
  };
  const module = { exports: {} as typeof import('./activity') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const Page = module.exports.default;
  const props = {
    loaderData: {
      scope: { viewerId: 'viewer', language: 'en' },
      ...(dataGeneration === undefined ? {} : { generation: dataGeneration }),
    } as ActivityPageData,
    params: {},
    matches: [],
  } as unknown as Parameters<typeof Page>[0];
  const ErrorBoundary = module.exports.ErrorBoundary;
  const html = renderToStaticMarkup(
    errorStatus ? <ErrorBoundary /> : <Page {...props} />,
  );
  return {
    html,
    effects,
    revalidations: () => revalidations,
    change: (query: Partial<ActivityQuery>) => change?.(query),
    next: () => nextSearch,
    headers: module.exports.headers,
    shouldRevalidate: module.exports.shouldRevalidate,
    clientLoader: module.exports.clientLoader,
    seeds: () => seeds,
    reloads: () => reloads,
  };
}

test('logout, account changes and language changes immediately hide stale private records', () => {
  for (const options of [{ viewer: null }, { viewer: 'other' }, { language: 'ko' }]) {
    const result = fixture(options);
    assert.doesNotMatch(result.html, /PRIVATE CONTRIBUTION/);
    assert.match(result.html, options.viewer === null ? /LOG IN/ : /LOADING/);
    result.effects.forEach((effect) => effect());
    assert.equal(result.revalidations(), 1);
  }
  const matching = fixture();
  assert.match(matching.html, /PRIVATE CONTRIBUTION/);
  matching.effects.forEach((effect) => effect());
  assert.equal(matching.revalidations(), 0);
});

test('season, status and tab switches reset paging while preserving other selected filters', () => {
  const result = fixture();
  result.change({ season: 'season-1', page: 1 });
  assert.equal(result.next()?.get('season'), 'season-1');
  assert.equal(result.next()?.get('status'), 'reviewing');
  assert.equal(result.next()?.get('page'), null);
  result.change({ tab: 'rewards', page: 1 });
  assert.equal(result.next()?.get('tab'), 'rewards');
  assert.equal(result.next()?.get('season'), 'season-0');
  assert.equal(result.next()?.get('page'), null);
  result.change({ status: 'draft' });
  assert.equal(result.next()?.get('status'), 'draft');
  assert.equal(result.next()?.get('page'), null);
  result.change({ page: 5 });
  assert.equal(result.next()?.get('page'), '5');
  assert.equal(result.next()?.get('status'), 'reviewing');
});

test('quick successive filter changes preserve the pending season navigation', () => {
  const result = fixture({ pendingSearch: '?season=season-1&tab=participation' });
  result.change({ status: 'draft' });
  assert.equal(result.next()?.get('season'), 'season-1');
  assert.equal(result.next()?.get('status'), 'draft');
});

test('personal activity responses cannot be stored in shared or browser caches', () => {
  const result = fixture();
  const headers = result.headers({} as Parameters<typeof result.headers>[0]);
  assert.deepEqual(headers, {
    'Cache-Control': 'private, no-store',
    Vary: 'Cookie, Accept-Language',
  });
});

test('unauthenticated loader responses show login rather than generic failure', () => {
  const unauthorized = fixture({ viewer: null, errorStatus: 401 });
  assert.match(unauthorized.html, /LOG IN/);
  assert.doesNotMatch(unauthorized.html, /ERROR|PRIVATE CONTRIBUTION/);
  const failure = fixture({ errorStatus: 500 });
  assert.match(failure.html, /ERROR/);
  assert.doesNotMatch(failure.html, /PRIVATE CONTRIBUTION/);
});

test('only verified SSR results seed the cache; cached navigations do not extend its lifetime', () => {
  const ssr = fixture();
  assert.equal('hydrate' in ssr.clientLoader, false);
  ssr.effects.forEach((effect) => effect());
  assert.equal(ssr.seeds(), 1);
  for (const options of [
    { viewer: 'other' },
    { language: 'ko' },
    { dataGeneration: 0 },
  ]) {
    const stale = fixture(options);
    stale.effects.forEach((effect) => effect());
    assert.equal(stale.seeds(), 0);
    assert.doesNotMatch(stale.html, /PRIVATE CONTRIBUTION/);
  }
  const cached = fixture({ dataGeneration: 1 });
  cached.effects.forEach((effect) => effect());
  assert.equal(cached.seeds(), 0);
  assert.match(cached.html, /PRIVATE CONTRIBUTION/);
});

test('tab navigation may use cache, while explicit refresh and mutations force a fresh server result', () => {
  const result = fixture();
  const currentUrl = new URL('https://boutlet.io/activity?tab=participation');
  const args = {
    currentUrl,
    nextUrl: new URL('https://boutlet.io/activity?tab=rewards'),
    defaultShouldRevalidate: true,
    currentParams: {},
    nextParams: {},
  };
  assert.equal(result.shouldRevalidate(args), true);
  assert.equal(result.reloads(), 0);
  result.shouldRevalidate({ ...args, nextUrl: currentUrl });
  assert.equal(result.reloads(), 1);
  result.shouldRevalidate({ ...args, formMethod: 'POST' });
  assert.equal(result.reloads(), 2);
});
