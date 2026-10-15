import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { it } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const requirePackage = createRequire(import.meta.url);
class ScopeError extends Error {}
const scope = { viewerId: null, language: 'ja' };
const emptyPage = {
  items: [],
  resources: { lockedPaywallsByPostId: {}, paywallsByPostId: {} },
  nextCursor: null,
  fetchedAt: 1234,
};
const post = {
  id: 'bout-one',
  title: 'Original title',
  preview: 'Original description',
  i18n: { ja: { title: '翻訳されたテーマ', preview: '翻訳された説明' } },
  publishedAt: '2026-10-15T00:00:00Z',
  boutContext: { role: 'BOUT', signalCount: 0 },
};
const page = { ...emptyPage, items: [post], nextCursor: 'cursor-2' };

type Query = {
  data?: { pages: unknown[] };
  error?: Error;
  isError?: boolean;
  isPending?: boolean;
  isFetching?: boolean;
  isFetchingNextPage?: boolean;
  isFetchNextPageError?: boolean;
  hasNextPage?: boolean;
};

function fixture({
  query = {},
  queries = {},
  wide = false,
  tab = 'issues',
  loading = false,
}: {
  query?: Query;
  queries?: Partial<Record<'bout' | 'mission', Query>>;
  wide?: boolean;
  tab?: string;
  loading?: boolean;
} = {}) {
  const react = requirePackage('react');
  const calls: unknown[] = [];
  const mocks: Record<string, unknown> = {
    react: {
      ...react,
      useState: (initial: unknown) => [
        initial === false ? wide : initial === 'issues' ? tab : initial,
        () => {},
      ],
      useEffect: () => {},
    },
    '~/lib/i18n': {
      useUiTranslation: () => (key: string, values?: Record<string, unknown>) =>
        values ? `${key}:${Object.values(values).join(',')}` : key,
    },
    '~/lib/explore/use-explore-posts': {
      useExplorePosts: (
        scope: unknown,
        request: { section: 'bout' | 'mission' },
        initialPage: unknown,
      ) => {
        calls.push({ scope, request, initialPage });
        return {
          data: initialPage ? { pages: [initialPage] } : undefined,
          isPending: !initialPage,
          fetchNextPage: () => {},
          refetch: () => {},
          ...query,
          ...queries[request.section],
        };
      },
    },
    '~/lib/explore/explore.types': {
      EXPLORE_CATEGORIES: ['all', 'crypto', 'finance', 'ai', 'society'].map((value) => ({
        value,
        label: `topic-${value}`,
      })),
    },
    '~/lib/explore/explore-filters': { EXPLORE_ISSUES_LIMIT: 5 },
    '~/lib/posts/home-posts.api': { ListScopeChangedError: ScopeError },
    '~/lib/posts/post-localized-path': {
      getLocalizedPostPath: (post: { id: string }, language: string) =>
        `/${language}/posts/${post.id}`,
    },
    '~/lib/date': { getTimeAgo: () => '2 hours ago' },
    '~/components/domain/post/post-item/components/post-bout-badges': {
      PostBoutBadges: ({ context }: { context: { role: string } }) => (
        <span data-badge={context.role} />
      ),
    },
    '~/components/domain/post/post-item/utils/post-article-preview': {
      getPostArticlePreview: (post: (typeof page.items)[number], language: string) => {
        const localized = post.i18n?.[language as 'ja'];
        return {
          title: localized?.title ?? post.title,
          description: localized?.preview ?? post.preview,
        };
      },
    },
    '~/components/ui/primitives/button': {
      Button: ({
        children,
        loading,
        onClick,
      }: {
        children: ReactNode;
        loading?: boolean;
        onClick?: () => void;
      }) => (
        <button aria-busy={loading} onClick={onClick}>
          {children}
        </button>
      ),
    },
    '~/components/ui/primitives/skeleton': {
      Skeleton: () => <span data-slot="skeleton" />,
    },
    'react-router': {
      Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
        <a href={to} {...props}>
          {children}
        </a>
      ),
    },
    './explore-issues': {
      ExploreIssues: () => <div data-section="issues">general-and-signal</div>,
    },
  };
  function load(path: string) {
    const source = ts.transpileModule(
      readFileSync(new URL(path, import.meta.url), 'utf8'),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      },
    ).outputText;
    const module = { exports: {} as Record<string, any> };
    new Function('require', 'module', 'exports', source)(
      (name: string) => {
        if (Object.hasOwn(mocks, name)) return mocks[name];
        if (
          [
            'react/jsx-runtime',
            'lucide-react',
            'tailwind-variants',
            '@base-ui/react/tabs',
          ].includes(name)
        )
          return requirePackage(name);
        throw new Error(`Unexpected live dependency: ${name}`);
      },
      module,
      module.exports,
    );
    return module.exports;
  }
  mocks['~/components/utils/merge-state-class-name'] = load(
    '../../../../components/utils/merge-state-class-name.ts',
  );
  mocks['./tabs.variants'] = load(
    '../../../../components/ui/primitives/tabs/tabs.variants.ts',
  );
  mocks['~/components/ui/primitives/tabs'] = load(
    '../../../../components/ui/primitives/tabs/tabs.tsx',
  );
  const recruitment = load('./explore-recruitments.tsx');
  mocks['./explore-recruitments'] = recruitment;
  const overview = load('./explore-overview.tsx');
  return {
    calls,
    recruitment: ({ page: initialPage = page, ...overrides }: Record<string, any> = {}) =>
      renderToStaticMarkup(
        <recruitment.ExploreRecruitments
          scope={scope}
          section="bout"
          query={{
            data: { pages: [initialPage] },
            fetchNextPage: () => {},
            refetch: () => {},
            ...query,
          }}
          reload={() => {}}
          {...overrides}
        />,
      ),
    overview: (overrides = {}) =>
      renderToStaticMarkup(
        <overview.ExploreOverview
          data={{
            mode: 'browse',
            scope,
            category: 'crypto',
            issues: page,
            bouts: page,
            missions: emptyPage,
            issuesError: false,
            boutsError: false,
            missionsError: false,
            ...overrides,
          }}
          loading={loading}
          refreshing={false}
          reload={() => {}}
          changeCategory={() => {}}
        />,
      ),
  };
}

it('renders localized recruitment cards with public zero counts, badges, and pagination', () => {
  const test = fixture({ query: { hasNextPage: true } });
  const html = test.recruitment();
  assert.match(html, /翻訳されたテーマ/);
  assert.match(html, /翻訳された説明/);
  assert.match(html, /href="\/ja\/posts\/bout-one"/);
  assert.match(html, /data-badge="BOUT"/);
  assert.match(html, /explore.participationCount:0/);
  assert.match(html, /explore.moreParticipation/);
  assert.equal(
    test.calls.length,
    0,
    'presentation does not subscribe to a second cache snapshot',
  );
});

it('does not invent a participation count when it is unavailable', () => {
  const html = fixture().recruitment({
    page: {
      ...page,
      items: [{ ...post, boutContext: { role: 'BOUT', signalCount: null } }],
    },
  });
  assert.doesNotMatch(html, /participationCount/);
});

it('deduplicates posts across recruitment pages and retains loaded items on pagination failure', () => {
  const html = fixture({
    query: { data: { pages: [page, page] }, isError: true, isFetchNextPageError: true },
  }).recruitment();
  assert.equal((html.match(/href="\/ja\/posts\/bout-one"/g) ?? []).length, 1);
  assert.match(html, /role="alert"/);
  assert.match(html, /explore.tryAgain/);
});

it('hides stale recruitment data after a viewer scope change', () => {
  const html = fixture({
    query: { isError: true, error: new ScopeError('scope changed') },
  }).recruitment();
  assert.doesNotMatch(html, /翻訳されたテーマ/);
  assert.match(html, /role="alert"/);
});

it('distinguishes empty recruitment sections from pending and failed sections', () => {
  assert.equal(fixture().recruitment({ page: emptyPage }), '');
  assert.match(
    fixture({ query: { isPending: true, data: undefined } }).recruitment(),
    /data-slot="skeleton"/,
  );
  assert.match(
    fixture({ query: { isError: true, data: undefined } }).recruitment(),
    /role="alert"/,
  );
});

it('uses real BUI tabs in narrow content and shows only the selected panel', () => {
  const test = fixture();
  const html = test.overview();
  assert.match(html, /data-slot="tabs"/);
  assert.match(html, /data-appearance="underline"/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /general-and-signal/);
  assert.doesNotMatch(html, /翻訳されたテーマ/);
  assert.deepEqual(
    test.calls.map((call: any) => call.request),
    [
      { section: 'bout', category: 'crypto' },
      { section: 'mission', category: 'crypto' },
    ],
  );
});

it('displays one set of recruitment cards in the participation tab and the wide layout', () => {
  const narrow = fixture({ tab: 'participation' }).overview();
  assert.match(narrow, /翻訳されたテーマ/);
  assert.doesNotMatch(narrow, /general-and-signal/);
  const wide = fixture({ wide: true }).overview();
  assert.doesNotMatch(wide, /role="tablist"/);
  assert.match(wide, /general-and-signal/);
  assert.equal((wide.match(/href="\/ja\/posts\/bout-one"/g) ?? []).length, 1);
  assert.doesNotMatch(wide, /explore.discoverMissions/);
});

it('shows reset guidance only for settled empty participation, not load failures', () => {
  const empty = fixture({ tab: 'participation' }).overview({ bouts: emptyPage });
  assert.match(empty, /explore.noParticipation/);
  assert.match(empty, /explore.seeAllTopics/);
  const failed = fixture({ tab: 'participation' }).overview({
    bouts: null,
    boutsError: true,
  });
  assert.match(failed, /explore.participationLoadError/);
  assert.doesNotMatch(failed, /explore.noParticipation/);
});

it('uses live cache data instead of the loader snapshot for combined empty state', () => {
  const fresh = fixture({
    tab: 'participation',
    queries: { bout: { data: { pages: [page] } } },
  });
  const populated = fresh.overview({ bouts: emptyPage });
  assert.match(populated, /翻訳されたテーマ/);
  assert.doesNotMatch(populated, /explore.noParticipation/);

  const cleared = fixture({
    tab: 'participation',
    queries: { bout: { data: { pages: [emptyPage] } } },
  });
  const empty = cleared.overview();
  assert.doesNotMatch(empty, /翻訳されたテーマ/);
  assert.match(empty, /explore.noParticipation/);
});

it('does not replace pending or failed live queries with an empty-state message', () => {
  const pending = fixture({
    tab: 'participation',
    queries: { bout: { data: undefined, isPending: true } },
  }).overview({ bouts: emptyPage });
  assert.match(pending, /data-slot="skeleton"/);
  assert.doesNotMatch(pending, /explore.noParticipation/);
  const failed = fixture({
    tab: 'participation',
    queries: { bout: { data: undefined, isError: true } },
  }).overview({ bouts: emptyPage });
  assert.match(failed, /explore.participationLoadError/);
  assert.doesNotMatch(failed, /explore.noParticipation/);
});

it('does not activate old-scope participation queries while changing viewer or topic', () => {
  const test = fixture({ tab: 'participation', loading: true });
  const html = test.overview();
  assert.deepEqual(
    test.calls.map((call: any) => call.initialPage),
    [null, null],
  );
  assert.match(html, /data-slot="skeleton"/);
  assert.doesNotMatch(html, /翻訳されたテーマ/);
});

it('keeps a loader error visible even if a previous query has cached recruitment data', () => {
  const test = fixture({
    tab: 'participation',
    queries: { bout: { data: { pages: [page] } } },
  });
  const html = test.overview({ bouts: null, boutsError: true });
  assert.match(html, /explore.participationLoadError/);
  assert.doesNotMatch(html, /翻訳されたテーマ/);
  assert.doesNotMatch(html, /explore.noParticipation/);
});
