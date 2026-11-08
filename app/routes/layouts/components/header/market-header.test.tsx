import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { hashKey } from '@tanstack/react-query';
import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import type { UIMatch } from 'react-router';
import { cn } from 'tailwind-variants';
import ts from 'typescript';

import type { useListScrollRestoration } from '~/hooks/use-list-scroll-restoration';
import { getLocalizedSitePath, stripSitePathLanguage } from '~/lib/i18n/site-path';
import { createUiTranslator, uiLanguage } from '~/lib/i18n/translate';
import * as marketNavigation from '~/lib/markets/detail-navigation';
import * as marketPresentation from '~/lib/markets/presentation';
import * as marketQueries from '~/lib/markets/queries';
import type { MarketDetailData, MarketsAssetsData } from '~/lib/markets/types';
import { isPostDetailPathname } from '~/lib/native/mobile-navigation';
import { appHeaderKind } from '~/lib/native/native-shell';
import { getPostBoutContextPath } from '~/lib/posts/post-bout-presentation';

import {
  type HeaderBackNavigation,
  reconcileHeaderBackNavigation,
} from './header-back-navigation';

const noop = () => null;
type ElementProps = Record<string, unknown> & { children?: ReactNode };
type Match = {
  id: string;
  handle?: unknown;
  loaderData?: MarketDetailData | { source: { id: string } };
};
type Toolbar = HeaderBackNavigation['toolbar'];
type ScrollOptions = Parameters<typeof useListScrollRestoration>[0];
type TestLocation = { pathname: string; key: string; search: string; state?: unknown };
type SearchUpdate = {
  params: URLSearchParams;
  options: { preventScrollReset?: boolean; state?: unknown };
};

function Link({ to, children, state: _state, ...props }: ElementProps & { to: string }) {
  return (
    <a {...props} href={to}>
      {children}
    </a>
  );
}

function Button({
  render,
  children,
  ...props
}: ElementProps & { render?: ReactElement<ElementProps> }) {
  const domProps = Object.fromEntries(
    Object.entries(props).filter(
      ([name]) => name.startsWith('aria-') || ['className', 'onClick'].includes(name),
    ),
  );
  return render ? (
    cloneElement(render, domProps, children)
  ) : (
    <button {...domProps}>{children}</button>
  );
}

/** Execute the production components with inert loaders and controlled hook state. */
function execute<Exports>(file: string, mocks: Record<string, unknown>): Exports {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(file, import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  );
  const inertDependency = new Proxy(
    { __esModule: true, default: noop },
    { get: (target, key) => Reflect.get(target, key) ?? noop },
  );
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => mocks[name] ?? inertDependency,
    module,
    module.exports,
  );
  return module.exports as Exports;
}

function sharedMocks(language: string) {
  const ui = createUiTranslator(language);
  return {
    '@tanstack/react-query': { hashKey },
    'react/jsx-runtime': jsxRuntime,
    'tailwind-variants': { cn },
    react: {
      useCallback: (callback: unknown) => callback,
      useEffect: noop,
      useMemo: (compute: () => unknown) => compute(),
      useState: (initial: unknown) => [initial, noop],
    },
    '~/components/ui/primitives/button': { Button },
    '~/components/page-seo': { PageSeo: noop, pageSeoRouteHandle: { pageSeo: true } },
    '~/hooks/use-list-scroll-restoration': {
      useListScrollRestoration: () => ({ current: null }),
    },
    '~/hooks/use-currency': { useCurrency: () => ['USD'] },
    '~/hooks/use-root-loader-data': {
      __esModule: true,
      default: () => ({ lang: language, user: null }),
    },
    '~/components/domain/native-shell-provider': {
      useNativeShell: () => ({ available: false, open: () => false }),
    },
    '~/lib/i18n': { uiLanguage, useUiTranslation: () => ui },
    '~/lib/i18n/site-path': { getLocalizedSitePath, stripSitePathLanguage },
    '~/lib/markets/detail-navigation': marketNavigation,
    '~/lib/markets/queries': marketQueries,
  };
}

function detailData(language = 'ko') {
  return {
    currency: 'USD',
    asset: { symbol: 'BTC' },
    scope: { language, viewerId: null },
    query: {
      exchange: 'upbit',
      quote: 'KRW',
      tab: 'all',
      from: null,
      to: null,
    },
    tickers: [{ base: 'BTC', type: 'spot', exchange: 'coinbase', quote: 'USD' }],
    markers: [],
    errors: {},
    posts: null,
    news: null,
  } as unknown as MarketDetailData;
}

function marketPage(
  pathname = '/markets/BTC',
  language = 'ko',
  options: {
    state?: unknown;
    params?: URLSearchParams;
    scrollCalls?: ScrollOptions[];
    searchUpdates?: SearchUpdate[];
  } = {},
) {
  const layout = { layout: 'grid', setLayout: noop };
  return execute<{
    default: (props: { loaderData: MarketDetailData }) => ReactNode;
    handle: unknown;
  }>('../../../pages/markets/market-detail.tsx', {
    ...sharedMocks(language),
    'react-router': {
      Link,
      useLocation: () => ({ pathname, key: 'market-detail-entry', state: options.state }),
      useNavigation: () => ({ state: 'idle' }),
      useRevalidator: () => ({ state: 'idle', revalidate: noop }),
      useSearchParams: () => [
        options.params ?? new URLSearchParams(),
        (params: URLSearchParams, navigateOptions: SearchUpdate['options']) => {
          options.searchUpdates?.push({ params, options: navigateOptions });
        },
      ],
    },
    '~/hooks/use-list-scroll-restoration': {
      useListScrollRestoration: (scrollOptions: ScrollOptions) => {
        options.scrollCalls?.push(scrollOptions);
        return { current: null };
      },
    },
    '~/lib/markets/presentation': { marketAssetName: () => 'Bitcoin' },
    '~/lib/markets/use-market-time-zone': { useMarketTimeZone: () => 'UTC' },
    '~/lib/markets/use-market-watchlist': {
      useMarketWatchlist: () => ({ symbols: [], toggle: noop }),
    },
    '~/stores/use-post-feed-view': {
      usePostFeedView: (select: (value: typeof layout) => unknown) => select(layout),
    },
    '~/lib/seo/site-seo': {
      getSitePageSeoUrl: () => `https://www.boutlet.io${pathname}`,
    },
  });
}

function headerFixture({
  pathname = '/markets/BTC',
  language = 'ko',
  state: locationState,
  matches,
  toolbar: initialToolbar = { mode: 'inline', animate: false },
  nativeShell = false,
  desktop = false,
  viewerHandle,
  historyAvailable = false,
}: {
  pathname?: string;
  language?: string;
  state?: unknown;
  matches: Match[];
  toolbar?: Toolbar;
  nativeShell?: boolean;
  desktop?: boolean;
  viewerHandle?: string;
  historyAvailable?: boolean;
}) {
  const location = { pathname, key: 'market-detail-entry', state: locationState };
  const navigation = { state: 'idle' };
  let currentMatches = matches;
  let toolbar = initialToolbar;
  const state: unknown[] = [];
  let cursor = 0;
  const opened: string[] = [];
  const revealEnabled: boolean[] = [];
  const component = execute<{ default: () => ReactNode }>('./mobile-header.tsx', {
    ...sharedMocks(language),
    '~/components/domain/native-shell-provider': {
      useNativeShell: () => ({
        available: nativeShell,
        open: (surface: string) => {
          opened.push(surface);
          return true;
        },
      }),
    },
    '~/hooks/use-root-loader-data': {
      __esModule: true,
      default: () => ({
        lang: language,
        boutletApp: nativeShell,
        user: viewerHandle
          ? { id: 'viewer', handle: viewerHandle, displayName: 'Alice' }
          : null,
      }),
    },
    react: {
      useState: (initial: unknown) => {
        const index = cursor++;
        if (!(index in state)) state[index] = initial;
        return [
          state[index],
          (next: unknown) => {
            state[index] = typeof next === 'function' ? next(state[index]) : next;
          },
        ];
      },
    },
    'react-router': {
      Link,
      useLocation: () => location,
      useNavigation: () => navigation,
      useMatches: (): UIMatch<Match['loaderData']>[] =>
        currentMatches.map((match) => ({
          id: match.id,
          pathname: location.pathname,
          params: {},
          handle: match.handle,
          loaderData: match.loaderData,
        })),
    },
    '~/components/svg/logo-icon.svg?react': {
      __esModule: true,
      default: () => <svg data-header-logo="" />,
    },
    '~/hooks/use-media-query': { useDesktopQuery: () => desktop },
    '~/hooks/use-scroll-reveal-toolbar': {
      useScrollRevealToolbar: ({ enabled }: { enabled: boolean }) => {
        revealEnabled.push(enabled);
        return {
          anchorRef: { current: null },
          toolbarRef: { current: null },
          ...(enabled ? toolbar : { mode: 'inline', animate: false }),
        };
      },
    },
    '~/lib/native/mobile-navigation': { isPostDetailPathname },
    '~/lib/native/native-shell': { appHeaderKind },
    '~/lib/posts/post-bout-presentation': { getPostBoutContextPath },
    '~/routes/pages/post/components/post-back-button': {
      PostBackButton: ({
        to,
        label,
        fallbackTo,
        fallbackLabel,
      }: {
        to?: string;
        label?: string;
        fallbackTo?: string;
        fallbackLabel?: string;
      }) => {
        const destination = to ?? (historyAvailable ? undefined : fallbackTo);
        return destination ? (
          <a href={destination} data-post-source-back="">
            {to ? label : fallbackLabel}
          </a>
        ) : (
          <button data-post-back="">Post back</button>
        );
      },
    },
    '~/stores/use-login-dialog-store': {
      useLoginDialogStore: (
        select: (value: { open: boolean; sequence: number }) => unknown,
      ) => select({ open: false, sequence: 0 }),
    },
    './header-back-context': { useHeaderBackVisible: () => false },
    './header-back-navigation': { reconcileHeaderBackNavigation },
  });
  return {
    location,
    navigation,
    opened,
    revealEnabled,
    render: () => {
      cursor = 0;
      return component.default();
    },
    setMatches: (next: Match[]) => {
      currentMatches = next;
    },
    setToolbar: (next: Toolbar) => {
      toolbar = next;
    },
  };
}

function findElement(
  tree: ReactNode,
  predicate: (element: ReactElement<ElementProps>) => boolean,
): ReactElement<ElementProps> | undefined {
  for (const child of Children.toArray(tree)) {
    if (!isValidElement<ElementProps>(child)) continue;
    if (predicate(child)) return child;
    const found = findElement(child.props.children, predicate);
    if (found) return found;
  }
}

function marketButton(tree: ReactNode) {
  const element = findElement(
    tree,
    (child) =>
      child.type === Button &&
      isValidElement<{ to?: string }>(child.props.render) &&
      child.props.render.props.to?.startsWith('/markets') === true,
  );
  assert.ok(element, 'the production header exposes a market-list link');
  return element;
}

function click(overrides: Record<string, unknown> = {}) {
  return {
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    ...overrides,
  };
}

test('connection lists share history-aware browser and native back with source fallback and reveal behavior', () => {
  for (const nativeShell of [false, true]) {
    for (const desktop of [false, true]) {
      for (const language of ['ko', 'en', 'ja']) {
        for (const historyAvailable of [false, true]) {
          const header = headerFixture({
            pathname: '/posts/source%2Fpost/connections',
            language,
            nativeShell,
            desktop,
            historyAvailable,
            matches: [
              {
                id: 'post-connections',
                handle: { mobileHeaderBack: 'post-source' },
                loaderData: { source: { id: 'source/post' } },
              },
            ],
          });
          for (const mode of ['inline', 'hidden', 'visible'] as const) {
            header.setToolbar({ mode, animate: mode !== 'inline' });
            const tree = header.render();
            const surface = findElement(tree, (child) => child.type === 'header');
            assert.equal(surface?.props['data-layout-header'], mode);
            assert.equal(header.revealEnabled.at(-1), true);
            assert.equal(surface?.props.inert, mode === 'hidden' ? true : undefined);
            const html = renderToStaticMarkup(tree);
            if (!nativeShell) assert.match(html, /href="\/explore"/);
            if (historyAvailable) {
              assert.match(html, /data-post-back/);
              assert.doesNotMatch(html, /data-header-logo|data-post-source-back/);
            } else {
              assert.match(html, /href="\/posts\/source%2Fpost"/);
              assert.ok(
                html.includes(createUiTranslator(language)('posts.connectionSourcePost')),
              );
              assert.doesNotMatch(html, /data-header-logo|data-post-back/);
            }
          }
        }
      }
    }
  }
});

test('post detail keeps history navigation after leaving the connected post list', () => {
  const header = headerFixture({
    pathname: '/posts/source/connections',
    matches: [
      {
        id: 'post-connections',
        handle: { mobileHeaderBack: 'post-source' },
        loaderData: { source: { id: 'source' } },
      },
    ],
  });
  assert.match(renderToStaticMarkup(header.render()), /data-post-source-back/);
  header.location.pathname = '/posts/source';
  header.location.key = 'source-post-entry';
  header.setMatches([{ id: 'post-detail', handle: { pageSeo: true } }]);
  const html = renderToStaticMarkup(header.render());
  assert.match(html, /data-post-back/);
  assert.doesNotMatch(html, /data-post-source-back/);
});

test('connection back navigation retains its clicked floating header until the destination commits', () => {
  for (const nativeShell of [false, true]) {
    for (const historyAvailable of [false, true]) {
      const original: Toolbar = {
        mode: 'visible',
        animate: false,
        anchorStyle: { height: 52 },
        toolbarStyle: { position: 'fixed', top: 0, left: 0, width: 390 },
      };
      const header = headerFixture({
        pathname: '/posts/source/connections',
        nativeShell,
        historyAvailable,
        toolbar: original,
        matches: [
          {
            id: 'post-connections',
            handle: { mobileHeaderBack: 'post-source' },
            loaderData: { source: { id: 'source' } },
          },
        ],
      });
      const backButton = (tree: ReactNode) => {
        const button = findElement(
          tree,
          (child) => child.props.fallbackTo === '/posts/source',
        );
        assert.ok(button);
        return button;
      };
      (backButton(header.render()).props.onNavigationStart as () => void)();
      header.setToolbar({ mode: 'hidden', animate: true, toolbarStyle: { top: -52 } });
      for (const pending of ['idle', 'loading']) {
        header.navigation.state = pending;
        const tree = header.render();
        const surface = findElement(tree, (child) => child.type === 'header');
        assert.equal(surface?.props['data-layout-header'], 'visible');
        assert.deepEqual(surface?.props.style, original.toolbarStyle);
        assert.equal(backButton(tree).props.navigationPending, true);
        assert.doesNotMatch(renderToStaticMarkup(tree), /data-header-logo/);
      }
      header.navigation.state = 'idle';
      header.location.pathname = '/';
      header.location.key = 'home-entry';
      header.setMatches([]);
      const committed = renderToStaticMarkup(header.render());
      assert.match(committed, /data-header-logo/);
      assert.doesNotMatch(committed, /data-post-back|data-post-source-back/);
    }
  }
});

test('connection errors keep history navigation even without source loader data', () => {
  for (const nativeShell of [false, true]) {
    const header = headerFixture({
      pathname: '/posts/source/connections',
      nativeShell,
      matches: [{ id: 'post-connections', handle: { mobileHeaderBack: 'post-source' } }],
    });
    const html = renderToStaticMarkup(header.render());
    assert.match(html, /data-post-back/);
    assert.doesNotMatch(html, /data-header-logo|data-post-source-back/);
  }
});

test('market detail header uses its real route marker and selected venue across neutral and localized URLs', () => {
  for (const [prefix, language] of [
    ['', 'ko'],
    ['/en', 'en'],
    ['/ja', 'ja'],
    ['/ko', 'ko'],
  ]) {
    const pathname = `${prefix}/markets/BTC`;
    const page = marketPage(pathname, language);
    assert.equal((page.handle as { pageSeo?: boolean }).pageSeo, true);
    const header = headerFixture({
      pathname,
      language,
      matches: [
        {
          id: prefix
            ? `localized-market-detail-${language}`
            : 'routes/pages/markets/market-detail',
          handle: page.handle,
          loaderData: detailData(language),
        },
      ],
    });
    const html = renderToStaticMarkup(header.render());
    assert.match(html, /href="\/markets\?exchange=coinbase&amp;quote=USD"/);
    assert.ok(html.includes(createUiTranslator(language)('markets.allMarkets')));
    assert.doesNotMatch(html, /data-header-logo|data-post-back/);
    assert.equal(marketButton(header.render()).props['aria-busy'], undefined);
  }
});

test('market detail errors retain the market-list header link without loader data', () => {
  const page = marketPage();
  const header = headerFixture({
    matches: [{ id: 'market-error', handle: page.handle }],
  });
  const html = renderToStaticMarkup(header.render());
  assert.match(html, /href="\/markets"/);
  assert.doesNotMatch(html, /data-header-logo|data-post-back/);
});

test('market list pages keep the home logo instead of the detail back link', () => {
  for (const pathname of ['/markets', '/ko/markets']) {
    const header = headerFixture({
      pathname,
      matches: [{ id: 'market-list', handle: { pageSeo: true } }],
    });
    const html = renderToStaticMarkup(header.render());
    assert.match(html, /href="\/ko"[^>]*><svg data-header-logo/);
    assert.doesNotMatch(html, /data-post-back|href="\/markets/);
  }
});

test('browser and native header logos link to the confirmed locale home directly', () => {
  for (const language of ['en', 'ja', 'ko'])
    for (const nativeShell of [false, true]) {
      const header = headerFixture({
        pathname: `/${language}`,
        language,
        matches: [],
        nativeShell,
      });
      const html = renderToStaticMarkup(header.render());
      assert.match(html, new RegExp(`href="/${language}"[^>]*><svg data-header-logo`));
      assert.doesNotMatch(html, /href="\/"/);
    }
});

test('wide app home renders a web header and requests the left native menu instead of a web overlay', () => {
  const header = headerFixture({
    pathname: '/',
    matches: [],
    nativeShell: true,
    desktop: true,
    viewerHandle: 'alice',
  });
  const tree = header.render();
  const html = renderToStaticMarkup(tree);
  assert.match(html, /data-app-web-header/);
  assert.match(html, /data-header-logo/);
  assert.doesNotMatch(html, /href="\/@alice"/);
  assert.doesNotMatch(html, /d:hidden|safe-area-inset-top/);
  const menu = findElement(
    tree,
    (child) =>
      child.type === Button &&
      child.props['aria-label'] === createUiTranslator('ko')('shell.menu_07692'),
  );
  assert.ok(menu);
  (menu.props.onClick as () => void)();
  assert.deepEqual(header.opened, ['main-menu']);
});

test('the owner profile has settings without a back button while detail screens retain header back navigation', () => {
  const profile = headerFixture({
    pathname: '/@alice',
    matches: [],
    nativeShell: true,
    desktop: true,
    viewerHandle: 'alice',
  });
  const settings = findElement(
    profile.render(),
    (child) =>
      child.type === Button &&
      child.props['aria-label'] === createUiTranslator('ko')('shell.settings_c14a5'),
  );
  assert.ok(settings);
  (settings.props.onClick as () => void)();
  assert.deepEqual(profile.opened, ['profile-menu']);
  const ownHtml = renderToStaticMarkup(profile.render());
  assert.doesNotMatch(ownHtml, /data-post-back/);
  assert.match(ownHtml, /href="\/activity"/);
  assert.ok(ownHtml.includes(createUiTranslator('ko')('shell.myActivity_6bc62')));
  assert.match(ownHtml, /ml-auto/);
  for (const pathname of ['/posts/42', '/@bob', '/posts/42/edit']) {
    const page = headerFixture({
      pathname,
      matches: [],
      nativeShell: true,
      desktop: true,
      viewerHandle: 'alice',
      toolbar: { mode: 'visible', animate: true },
    });
    const html = renderToStaticMarkup(page.render());
    assert.match(html, /data-post-back/);
    assert.doesNotMatch(html, /data-header-logo/);
    assert.equal(
      findElement(
        page.render(),
        (child) =>
          child.props['aria-label'] === createUiTranslator('ko')('shell.settings_c14a5'),
      ),
      undefined,
    );
  }
});

test('the app owner profile keeps its header in flow, including when returning from another profile', () => {
  for (const pathname of [
    '/@alice',
    '/@alice/',
    '/@%61lice/accounts',
    '/@alice/block-users',
  ]) {
    for (const desktop of [false, true]) {
      const header = headerFixture({
        pathname: '/@bob',
        matches: [],
        nativeShell: true,
        desktop,
        viewerHandle: 'alice',
        toolbar: {
          mode: 'visible',
          animate: true,
          anchorStyle: { height: 60 },
          toolbarStyle: { position: 'fixed', top: 0 },
        },
      });
      const other = header.render();
      assert.equal(header.revealEnabled.at(-1), true);
      assert.equal(
        findElement(other, (child) => child.type === 'header')?.props[
          'data-layout-header'
        ],
        'visible',
      );
      assert.match(renderToStaticMarkup(other), /data-post-back/);
      header.location.pathname = pathname;
      const own = header.render();
      const toolbar = findElement(own, (child) => child.type === 'header');
      assert.equal(header.revealEnabled.at(-1), false);
      assert.equal(toolbar?.props['data-layout-header'], 'inline');
      assert.equal(toolbar?.props.style, undefined);
      assert.equal(toolbar?.props.inert, undefined);
      assert.doesNotMatch(
        renderToStaticMarkup(own),
        /data-post-back|position:fixed|translate-y|transition-transform/,
      );
      assert.match(renderToStaticMarkup(own), /href="\/activity"/);
      header.location.pathname = '/@bob';
      assert.equal(
        findElement(header.render(), (child) => child.type === 'header')?.props[
          'data-layout-header'
        ],
        'visible',
      );
      assert.equal(header.revealEnabled.at(-1), true);
    }
  }
});

test('browser owner profiles retain the existing scroll-reveal header', () => {
  for (const desktop of [false, true]) {
    const header = headerFixture({
      pathname: '/@alice',
      matches: [],
      nativeShell: false,
      desktop,
      viewerHandle: 'alice',
      toolbar: { mode: 'hidden', animate: true },
    });
    assert.equal(
      findElement(header.render(), (child) => child.type === 'header')?.props[
        'data-layout-header'
      ],
      'hidden',
    );
    assert.equal(header.revealEnabled.at(-1), true);
  }
});

test('app compose has no header or floating slot in phone and tablet layouts while browser compose retains its header', () => {
  for (const pathname of [
    '/compose',
    '/compose/',
    '/compose?draft=1',
    '/compose/?channel=tech',
  ]) {
    for (const desktop of [false, true]) {
      for (const mode of ['inline', 'visible', 'hidden'] as const) {
        const header = headerFixture({
          pathname,
          matches: [],
          nativeShell: true,
          desktop,
          toolbar: { mode, animate: true },
        });
        assert.equal(header.render(), null);
        assert.equal(header.revealEnabled.at(-1), false);
      }
    }
  }
  for (const desktop of [false, true]) {
    const browser = headerFixture({
      pathname: '/compose',
      matches: [],
      nativeShell: false,
      desktop,
    });
    assert.notEqual(browser.render(), null);
    assert.equal(browser.revealEnabled.at(-1), true);
  }
});

test('app channel back link keeps its channel-list destination with the same understated text style as post back', () => {
  for (const language of ['ko', 'en', 'ja']) {
    const header = headerFixture({
      pathname: '/channels/news',
      matches: [],
      nativeShell: true,
      language,
    });
    const channel = findElement(
      header.render(),
      (element) =>
        element.type === Button &&
        isValidElement<{ to?: string }>(element.props.render) &&
        element.props.render.props.to === '/channels',
    );
    assert.ok(channel);
    const classes = (channel.props.className as string).split(' ');
    for (const name of ['text-sm', 'font-normal', 'text-muted-foreground'])
      assert.ok(classes.includes(name));
    const html = renderToStaticMarkup(header.render());
    assert.match(html, /href="\/channels"/);
    assert.ok(html.includes(createUiTranslator(language)('shell.channels_0bbf7')));
    assert.doesNotMatch(html, /data-post-back/);
  }
  const browser = headerFixture({
    pathname: '/channels/news',
    matches: [],
    nativeShell: false,
  });
  const html = renderToStaticMarkup(browser.render());
  assert.match(html, /data-header-logo/);
  assert.doesNotMatch(html, /data-app-web-header|href="\/channels"/);
});

test('all app main headers omit the redundant profile shortcut for signed-in and signed-out users', () => {
  for (const language of ['ko', 'en', 'ja']) {
    const ui = createUiTranslator(language);
    for (const route of ['/', '/leaderboard', '/activity', '/bookmarks', '/markets']) {
      const paths =
        route === '/'
          ? ['/', `/${language}/`]
          : route === '/markets'
            ? [route, `/${language}${route}/`]
            : [route, `${route}/`];
      for (const pathname of paths) {
        for (const viewerHandle of [undefined, 'alice']) {
          for (const desktop of [false, true]) {
            const header = headerFixture({
              pathname,
              matches: [],
              nativeShell: true,
              viewerHandle,
              desktop,
              language,
            });
            const tree = header.render();
            const html = renderToStaticMarkup(tree);
            assert.match(html, /data-app-web-header/);
            assert.match(html, /data-header-logo/);
            assert.doesNotMatch(html, /href="\/@alice"|href="\/activity"/);
            for (const label of [ui('shell.myPage_f5c32'), ui('shell.settings_c14a5')]) {
              assert.equal(
                findElement(tree, (element) => element.props['aria-label'] === label),
                undefined,
              );
            }
            const menu = findElement(
              tree,
              (element) =>
                element.type === Button &&
                element.props['aria-label'] === ui('shell.menu_07692'),
            );
            assert.ok(menu, 'the native main menu remains available');
            (menu.props.onClick as () => void)();
            assert.deepEqual(header.opened, ['main-menu']);
          }
        }
      }
    }
  }
});

test('ordinary mobile browsers retain their existing header logo, explore button and web menu', () => {
  const ui = createUiTranslator('ko');
  for (const pathname of ['/', '/leaderboard', '/activity', '/bookmarks', '/markets']) {
    for (const viewerHandle of [undefined, 'alice']) {
      const header = headerFixture({ pathname, matches: [], viewerHandle });
      const tree = header.render();
      const html = renderToStaticMarkup(tree);
      assert.match(html, /data-header-logo/);
      assert.match(html, /href="\/explore"/);
      assert.doesNotMatch(html, /data-app-web-header/);
      assert.ok(
        findElement(
          tree,
          (element) => element.props['aria-label'] === ui('shell.menu_07692'),
        ),
      );
      assert.deepEqual(header.opened, []);
    }
  }
});

test('the owner nested profile screens omit redundant header back navigation and other profiles never gain owner controls', () => {
  for (const pathname of [
    '/@alice/accounts',
    '/@alice/block-users',
    '/%40alice/accounts/',
    '/@alice/block-users/',
  ]) {
    const header = headerFixture({
      pathname,
      matches: [],
      nativeShell: true,
      viewerHandle: 'alice',
    });
    const html = renderToStaticMarkup(header.render());
    assert.doesNotMatch(html, /data-post-back/);
    assert.ok(
      findElement(
        header.render(),
        (element) =>
          element.props['aria-label'] ===
          createUiTranslator('ko')('shell.settings_c14a5'),
      ),
    );
  }
  for (const pathname of ['/@alice/', '/%40alice', '/@alice']) {
    const own = headerFixture({
      pathname,
      matches: [],
      nativeShell: true,
      viewerHandle: 'alice',
    });
    assert.doesNotMatch(renderToStaticMarkup(own.render()), /data-post-back/);
  }
  const other = headerFixture({
    pathname: '/@bob',
    matches: [],
    nativeShell: true,
    viewerHandle: 'alice',
  });
  assert.match(renderToStaticMarkup(other.render()), /data-post-back/);
  assert.equal(
    findElement(
      other.render(),
      (element) =>
        element.props['aria-label'] === createUiTranslator('ko')('shell.settings_c14a5'),
    ),
    undefined,
  );
});

test('app explore, channel directory and notifications start directly with page content', () => {
  for (const pathname of ['/explore', '/channels', '/notifications'])
    assert.equal(
      headerFixture({ pathname, matches: [], nativeShell: true }).render(),
      null,
    );
  assert.notEqual(
    headerFixture({
      pathname: '/notifications',
      matches: [],
      nativeShell: false,
    }).render(),
    null,
  );
});

test('desktop body link and mobile header share the actual fallback venue and body link is desktop-only', () => {
  const page = marketPage();
  const tree = page.default({ loaderData: detailData() });
  const link = findElement(
    tree,
    (child) =>
      child.type === Button &&
      isValidElement<{ to?: string }>(child.props.render) &&
      child.props.render.props.to === '/markets?exchange=coinbase&quote=USD',
  );
  assert.ok(link, 'production body retains its market-list link');
  const classes = String(link.props.className).split(/\s+/);
  assert.ok(classes.includes('hidden'));
  assert.ok(classes.includes('d:inline-flex'));
});

test('market back clicks retain the market link and floating geometry until the destination commits', () => {
  const page = marketPage();
  const original: Toolbar = {
    mode: 'visible',
    animate: false,
    anchorStyle: { height: 52 },
    toolbarStyle: { position: 'fixed', top: 0, left: 0, width: 390 },
  };
  const header = headerFixture({
    toolbar: original,
    matches: [{ id: 'market-detail', handle: page.handle, loaderData: detailData() }],
  });
  const first = marketButton(header.render());
  (first.props.onClick as (event: ReturnType<typeof click>) => void)(click());
  header.setToolbar({ mode: 'hidden', animate: true, toolbarStyle: { top: -52 } });
  for (const state of ['idle', 'loading']) {
    header.navigation.state = state;
    const tree = header.render();
    const surface = findElement(tree, (child) => child.type === 'header');
    assert.equal(surface?.props['data-layout-header'], 'visible');
    assert.deepEqual(surface?.props.style, original.toolbarStyle);
    assert.equal(marketButton(tree).props['aria-busy'], true);
    assert.doesNotMatch(renderToStaticMarkup(tree), /data-post-back|data-header-logo/);
  }
  header.navigation.state = 'idle';
  header.location.pathname = '/markets';
  header.location.key = 'market-list-entry';
  header.setMatches([{ id: 'market-list', handle: { pageSeo: true } }]);
  const committed = renderToStaticMarkup(header.render());
  assert.match(committed, /data-header-logo/);
  assert.doesNotMatch(committed, /aria-busy="true"|data-post-back/);
});

test('modified market clicks preserve native link behavior without freezing the toolbar', () => {
  const page = marketPage();
  for (const override of [
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ]) {
    const header = headerFixture({
      toolbar: { mode: 'visible', animate: false },
      matches: [{ id: 'market-detail', handle: page.handle, loaderData: detailData() }],
    });
    const event = click(override);
    (
      marketButton(header.render()).props.onClick as (
        event: ReturnType<typeof click>,
      ) => void
    )(event);
    assert.equal(event.defaultPrevented, false);
    header.setToolbar({ mode: 'hidden', animate: true });
    const tree = header.render();
    assert.equal(
      findElement(tree, (child) => child.type === 'header')?.props['data-layout-header'],
      'hidden',
    );
    assert.equal(marketButton(tree).props['aria-busy'], undefined);
  }
});

function findElements(
  tree: ReactNode,
  predicate: (element: ReactElement<ElementProps>) => boolean,
): ReactElement<ElementProps>[] {
  return Children.toArray(tree).flatMap((child) => {
    if (!isValidElement<ElementProps>(child)) return [];
    return [
      ...(predicate(child) ? [child] : []),
      ...findElements(child.props.children, predicate),
    ];
  });
}

function marketListFixture(
  data: MarketsAssetsData,
  location: TestLocation,
  layout: 'grid' | 'list',
) {
  const scrollCalls: ScrollOptions[] = [];
  const queryCalls: { queryKey: readonly unknown[] }[] = [];
  const listRef = { current: null };
  const page = execute<{
    MarketAssetList: (props: {
      data: MarketsAssetsData;
      layout: 'grid' | 'list';
      bookmarks: string[];
      toggle: () => boolean;
      paginationEnabled: boolean;
    }) => ReactElement<ElementProps>;
  }>('../../../pages/markets/components/market-asset-list.tsx', {
    ...sharedMocks(data.scope.language),
    '@tanstack/react-query': {
      hashKey,
      useInfiniteQuery: (options: { queryKey: readonly unknown[] }) => {
        queryCalls.push(options);
        return { data: { pages: [data] }, fetchNextPage: noop };
      },
    },
    'react-router': { Link, useLocation: () => location },
    '~/hooks/use-currency': { useCurrency: () => ['USD'] },
    '~/hooks/use-exchange-rates': { useExchangeRates: () => ({ USD: 1 }) },
    '~/hooks/use-list-scroll-restoration': {
      useListScrollRestoration: (options: ScrollOptions) => {
        scrollCalls.push(options);
        return listRef;
      },
    },
    '~/lib/currency/exchange-rates': { convertCurrencyAmount: () => null },
    '~/lib/markets/presentation': marketPresentation,
    '~/lib/markets/use-market-tickers': {
      useMarketTickerStream: noop,
      useMarketTicker: (_market: string, ticker: unknown) => ticker,
    },
  });
  const tree = page.MarketAssetList({
    data,
    layout,
    bookmarks: [],
    toggle: () => true,
    paginationEnabled: true,
  });
  // Resolve each real row component so navigation props and stable wrappers are observable.
  const rows = findElements(tree, (element) => Boolean(element.props.asset)).map(
    (element) => {
      assert.equal(typeof element.type, 'function');
      return (element.type as (props: ElementProps) => ReactNode)(element.props);
    },
  );
  return { tree, rows, scrollCalls, queryCalls, listRef };
}

function listData(): MarketsAssetsData {
  return {
    currency: 'USD',
    scope: { language: 'en', viewerId: 'viewer-A' },
    query: {
      keyword: 'coin',
      orderBy: 'gainers',
      view: 'watchlist',
      symbols: ['BTC', 'ETH'],
      exchange: 'binance',
      quote: 'USDT',
      cursor: null,
    },
    assets: {
      items: [
        { symbol: 'BTC', name: 'Bitcoin' },
        { symbol: 'ETH', name: 'Ethereum' },
      ],
    },
    tickers: ['BTC', 'ETH'].map((base) => ({
      base,
      exchange: 'binance',
      quote: 'USDT',
      type: 'spot',
    })),
    storiesBySymbol: {},
    errors: { assets: false, tickers: false, stories: false },
  } as unknown as MarketsAssetsData;
}

const listLocation: TestLocation = {
  pathname: '/en/markets',
  key: 'filtered-list-entry',
  search:
    '?keyword=coin&orderBy=gainers&view=watchlist&symbols=BTC%2CETH&exchange=binance&quote=USDT',
};

test('all market row links retain list filters and history, with stable anchors and the query cache key in both layouts', () => {
  const data = listData();
  const originState = marketNavigation.createMarketDetailNavigationState(listLocation);
  for (const layout of ['list', 'grid'] as const) {
    const fixture = marketListFixture(data, listLocation, layout);
    assert.equal(fixture.tree.props.ref, fixture.listRef);
    assert.equal(fixture.scrollCalls.length, 1);
    assert.equal(fixture.queryCalls.length, 1);
    const scroll = fixture.scrollCalls[0];
    assert.equal(
      scroll.queryKey,
      fixture.queryCalls[0].queryKey,
      'data and scroll snapshots share the exact query key',
    );
    assert.deepEqual(scroll.queryKey, [
      'markets',
      'assets',
      'related-stories-v2',
      data.scope,
      data.query,
    ]);
    assert.equal(scroll.scopeKey, hashKey([data.scope.viewerId]));
    assert.equal(scroll.itemCount, 2);
    assert.equal(scroll.ready, true);
    assert.equal(scroll.viewKey, layout);
    assert.equal(scroll.restoreEntryKey, undefined);
    assert.deepEqual(
      fixture.rows.map((row) => {
        assert.ok(isValidElement<ElementProps>(row));
        return row.props['data-list-item-id'];
      }),
      ['BTC', 'ETH'],
    );
    for (const [index, row] of fixture.rows.entries()) {
      const symbol = index === 0 ? 'BTC' : 'ETH';
      const links = findElements(row, (element) => element.type === Link);
      assert.equal(
        links.length,
        3,
        'name, price and explore-stories links all navigate to detail',
      );
      for (const link of links) {
        assert.equal(link.props.to, `/markets/${symbol}?exchange=binance&quote=USDT`);
        assert.deepEqual(link.props.state, originState);
      }
    }
    const back = marketNavigation.getMarketDetailBackLink(originState, detailData());
    const returned = marketListFixture(
      data,
      {
        pathname: '/markets',
        key: 'explicit-return-entry',
        search: listLocation.search,
        state: back.state,
      },
      layout,
    );
    assert.equal(back.to, `/markets${listLocation.search}`);
    assert.equal(returned.scrollCalls[0].restoreEntryKey, listLocation.key);
    assert.equal(hashKey(returned.scrollCalls[0].queryKey), hashKey(scroll.queryKey));
    assert.equal(returned.scrollCalls[0].viewKey, scroll.viewKey);
    assert.equal(returned.scrollCalls[0].scopeKey, scroll.scopeKey);
  }
});

test('desktop and mobile all-market links share the origin filters and scroll restore entry', () => {
  const state = marketNavigation.createMarketDetailNavigationState(listLocation);
  const expected = marketNavigation.getMarketDetailBackLink(state, detailData());
  const page = marketPage('/markets/BTC', 'ko', { state });
  const bodyButton = findElement(
    page.default({ loaderData: detailData() }),
    (element) =>
      element.type === Button &&
      isValidElement<{ to?: string }>(element.props.render) &&
      element.props.render.props.to === expected.to,
  );
  assert.ok(bodyButton);
  const body = bodyButton.props.render;
  assert.ok(isValidElement<ElementProps>(body));
  assert.equal(body.props.to, expected.to);
  assert.deepEqual(body.props.state, expected.state);
  const header = headerFixture({
    state,
    matches: [{ id: 'market-detail', handle: page.handle, loaderData: detailData() }],
  });
  const mobile = marketButton(header.render()).props.render;
  assert.ok(isValidElement<ElementProps>(mobile));
  assert.equal(mobile.props.to, body.props.to);
  assert.deepEqual(mobile.props.state, body.props.state);
  assert.match(renderToStaticMarkup(header.render()), /view=watchlist/);
  assert.doesNotMatch(renderToStaticMarkup(header.render()), /state=/);
});

test('detail chart and story controls preserve the list origin while replacing only detail search state', () => {
  const state = marketNavigation.createMarketDetailNavigationState(listLocation);
  const params = new URLSearchParams(
    'exchange=coinbase&quote=USD&tab=all&unit=30m&from=1000&to=2000&postsCursor=old-posts&newsCursor=old-news',
  );
  const searchUpdates: SearchUpdate[] = [];
  const scrollCalls: ScrollOptions[] = [];
  const data = detailData();
  data.query.from = 1000;
  data.query.to = 2000;
  const page = marketPage('/markets/BTC', 'ko', {
    state,
    params,
    searchUpdates,
    scrollCalls,
  });
  const tree = page.default({ loaderData: data });
  assert.equal(scrollCalls.length, 1);
  assert.equal(scrollCalls[0].preserveScrollOnSearchChange, true);
  assert.equal(scrollCalls[0].viewKey, 'market-detail');
  assert.equal(scrollCalls[0].scopeKey, hashKey([data.scope.viewerId]));
  assert.deepEqual(scrollCalls[0].queryKey, [
    'markets',
    'detail',
    data.scope,
    data.asset.symbol,
    data.query,
  ]);
  assert.ok(findElement(tree, (element) => element.type === 'section')?.props.ref);
  const invoke = (
    predicate: (element: ReactElement<ElementProps>) => boolean,
    callback: string,
    value: unknown,
  ) => {
    const element = findElement(tree, predicate);
    assert.ok(element, `production detail renders ${callback}`);
    (element.props[callback] as (value: unknown) => void)(value);
    const result = searchUpdates.at(-1)!;
    assert.deepEqual(result.options, { preventScrollReset: true, state });
    assert.equal(result.params.has('postsCursor'), false);
    assert.equal(result.params.has('newsCursor'), false);
    assert.equal(
      params.get('postsCursor'),
      'old-posts',
      'controls leave the current params object untouched',
    );
    return result.params;
  };
  const venue = invoke(
    (element) => Boolean(element.props.venue && element.props.onChange),
    'onChange',
    { exchange: 'binance', quote: 'USDT' },
  );
  const chartVenueControl = findElement(tree, (element) =>
    Boolean(element.props.venue && element.props.onChange),
  );
  const tickerVenueControl = findElement(tree, (element) =>
    Boolean(element.props.onSelectVenue),
  );
  assert.ok(chartVenueControl);
  assert.ok(tickerVenueControl);
  assert.equal(tickerVenueControl.props.onSelectVenue, chartVenueControl.props.onChange);
  assert.equal(venue.get('exchange'), 'binance');
  assert.equal(venue.get('quote'), 'USDT');
  assert.equal(venue.has('from'), false);
  assert.equal(venue.has('to'), false);
  const unit = invoke(
    (element) => element.props.label === createUiTranslator('ko')('markets.interval'),
    'onChange',
    '1h',
  );
  assert.equal(unit.get('unit'), '1h');
  assert.equal(unit.has('from'), false);
  assert.equal(unit.has('to'), false);
  const range = invoke(
    (element) => Boolean(element.props.onSelectRange),
    'onSelectRange',
    { from: 3000, to: 4000 },
  );
  assert.equal(range.get('from'), '3000');
  assert.equal(range.get('to'), '4000');
  const tab = invoke(
    (element) => Boolean(element.props.onValueChange),
    'onValueChange',
    'news',
  );
  assert.equal(tab.get('tab'), 'news');
  assert.equal(tab.get('from'), '1000');
  const clear = invoke(
    (element) =>
      element.props['aria-label'] === createUiTranslator('ko')('markets.clearRange'),
    'onClick',
    undefined,
  );
  assert.equal(clear.has('from'), false);
  assert.equal(clear.has('to'), false);
  assert.equal(searchUpdates.length, 5);
  const header = headerFixture({
    state: searchUpdates.at(-1)?.options.state,
    matches: [{ id: 'market-detail', handle: page.handle, loaderData: data }],
  });
  const back = marketButton(header.render()).props.render;
  assert.ok(isValidElement<ElementProps>(back));
  assert.equal(back.props.to, `/markets${listLocation.search}`);
  assert.deepEqual(back.props.state, { marketListRestoreEntryKey: listLocation.key });
});
