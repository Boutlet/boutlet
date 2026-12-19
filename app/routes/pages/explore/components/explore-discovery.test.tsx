import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { it } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { EXPLORE_CATEGORIES } from '~/lib/explore/explore.types';
import { UiLocaleProvider } from '~/lib/i18n';
import { createUiTranslator } from '~/lib/i18n/translate';
import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { ExploreIssueMeta } from './explore-issue-meta';

const requirePackage = createRequire(import.meta.url);
const koreanUi = createUiTranslator('ko');
const categoryLabels = new Set<string>(EXPLORE_CATEGORIES.map(({ label }) => label));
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
  queries?: Partial<Record<'issues' | 'participation', Query>>;
  wide?: boolean;
  tab?: string;
  loading?: boolean;
} = {}) {
  const react = requirePackage('react');
  const calls: unknown[] = [];
  const continuationScopes: string[] = [];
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
      useUiTranslation: () => (key: string, values?: Record<string, unknown>) => {
        if (categoryLabels.has(key)) return koreanUi(key);
        return values ? `${key}:${Object.values(values).join(',')}` : key;
      },
    },
    '~/lib/explore/use-explore-posts': {
      useExplorePosts: (
        scope: unknown,
        request: { section: 'issues' | 'participation' },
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
    '~/lib/explore/explore.types': { EXPLORE_CATEGORIES },
    '@tanstack/react-query': { useQueryClient: () => ({}), hashKey: JSON.stringify },
    '~/lib/explore/explore-posts-cache': {
      explorePostsKey: (scope: unknown, request: unknown) => ['explore', scope, request],
    },
    'react-blurhash': { Blurhash: () => null },
    '~/components/ui/patterns/lazy-image': {
      LazyImage: ({ src }: { src: string }) => <img src={src} alt="" />,
    },
    '~/lib/posts/home-posts-cache': { refreshCachedPostFiles: async () => {} },
    '~/routes/pages/explore/components/explore-issue-meta': {
      ExploreIssueMeta: () => <span>issue-metadata</span>,
    },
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
      getPostArticleThumbnail: (
        post: { id: string },
        files: Record<string, { url: string }> | undefined,
      ) => files?.[post.id],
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
      ExploreIssues: ({ active }: { active: boolean }) => (
        <div data-section="issues" data-active={active}>
          general-and-signal
        </div>
      ),
    },
    './explore-list-continuation': {
      ExploreListContinuation: ({
        query,
        scopeKey,
        itemCount,
        active,
        completeMessage,
        errorMessage,
      }: {
        query: Query;
        scopeKey: string;
        itemCount: number;
        active: boolean;
        completeMessage: string;
        errorMessage: string;
      }) => {
        continuationScopes.push(scopeKey);
        return (
          <div data-continuation-count={itemCount} data-active={active}>
            {query.isError ? (
              <div role="alert">
                {errorMessage}
                <button>explore.tryAgain</button>
              </div>
            ) : query.hasNextPage ? (
              <button>explore.morePosts</button>
            ) : itemCount > 0 ? (
              <p>{completeMessage}</p>
            ) : null}
          </div>
        );
      },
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
  const issues = load('./explore-issues.tsx');
  return {
    calls,
    continuationScopes,
    issues: (overrides = {}) =>
      renderToStaticMarkup(
        <issues.ExploreIssues
          scope={scope}
          category="crypto-economy"
          page={page}
          reload={() => {}}
          emptyMessage="empty-issues"
          {...overrides}
        />,
      ),
    recruitment: ({ page: initialPage = page, ...overrides }: Record<string, any> = {}) =>
      renderToStaticMarkup(
        <recruitment.ExploreRecruitments
          scope={scope}
          category="crypto-economy"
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
            category: 'crypto-economy',
            issues: page,
            participation: page,
            issuesError: false,
            participationError: false,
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

it('shows comments and reactions without a view count in issue lists', () => {
  const issue = { ...createPostCardFixture('standard', 'NOTE'), viewCount: 4321 };
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <ExploreIssueMeta post={issue} language="ko" />
    </UiLocaleProvider>,
  );
  assert.match(html, /댓글/);
  assert.match(html, /반응/);
  assert.doesNotMatch(html, /조회수|4,321|4\.3천/);
});

it('renders localized recruitment cards with public zero counts, badges, and pagination', () => {
  const test = fixture({ query: { hasNextPage: true } });
  const html = test.recruitment();
  assert.match(html, /翻訳されたテーマ/);
  assert.match(html, /翻訳された説明/);
  assert.match(html, /href="\/ja\/posts\/bout-one"/);
  assert.match(html, /data-badge="BOUT"/);
  assert.match(html, /explore.participationCount:0/);
  assert.match(html, /explore.morePosts/);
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
  assert.match(fixture().recruitment({ page: emptyPage }), /data-continuation-count="0"/);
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
    [{ section: 'participation', category: 'crypto-economy' }],
  );
});

it('shows four Explore topics in the requested Korean order', () => {
  const html = fixture().overview();
  const categoryGroup = html.match(
    /<div[^>]*role="group"[^>]*aria-label="explore\.exploreCategories_7a09c"[^>]*>(.*?)<\/div>/,
  )?.[1];
  assert.ok(categoryGroup);
  const labels = [...categoryGroup.matchAll(/<button[^>]*>([^<]+)<\/button>/g)];
  assert.deepEqual(
    labels.map((match) => match[1]),
    ['전체', '크립토·경제', 'AI·테크', '사회·문화'],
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
  const empty = fixture({ tab: 'participation' }).overview({ participation: emptyPage });
  assert.match(empty, /explore.noParticipation/);
  assert.match(empty, /explore.seeAllTopics/);
  const failed = fixture({ tab: 'participation' }).overview({
    participation: null,
    participationError: true,
  });
  assert.match(failed, /explore.participationLoadError/);
  assert.doesNotMatch(failed, /explore.noParticipation/);
});

it('uses live cache data instead of the loader snapshot for combined empty state', () => {
  const fresh = fixture({
    tab: 'participation',
    queries: { participation: { data: { pages: [page] } } },
  });
  const populated = fresh.overview({ participation: emptyPage });
  assert.match(populated, /翻訳されたテーマ/);
  assert.doesNotMatch(populated, /explore.noParticipation/);

  const cleared = fixture({
    tab: 'participation',
    queries: { participation: { data: { pages: [emptyPage] } } },
  });
  const empty = cleared.overview();
  assert.doesNotMatch(empty, /翻訳されたテーマ/);
  assert.match(empty, /explore.noParticipation/);
});

it('does not replace pending or failed live queries with an empty-state message', () => {
  const pending = fixture({
    tab: 'participation',
    queries: { participation: { data: undefined, isPending: true } },
  }).overview({ participation: emptyPage });
  assert.match(pending, /data-slot="skeleton"/);
  assert.doesNotMatch(pending, /explore.noParticipation/);
  const failed = fixture({
    tab: 'participation',
    queries: { participation: { data: undefined, isError: true } },
  }).overview({ participation: emptyPage });
  assert.match(failed, /explore.participationLoadError/);
  assert.doesNotMatch(failed, /explore.noParticipation/);
});

it('does not activate old-scope participation queries while changing viewer or topic', () => {
  const test = fixture({ tab: 'participation', loading: true });
  const html = test.overview();
  assert.deepEqual(
    test.calls.map((call: any) => call.initialPage),
    [null],
  );
  assert.match(html, /data-slot="skeleton"/);
  assert.doesNotMatch(html, /翻訳されたテーマ/);
});

it('keeps a loader error visible even if a previous query has cached recruitment data', () => {
  const test = fixture({
    tab: 'participation',
    queries: { participation: { data: { pages: [page] } } },
  });
  const html = test.overview({ participation: null, participationError: true });
  assert.match(html, /explore.participationLoadError/);
  assert.doesNotMatch(html, /翻訳されたテーマ/);
  assert.doesNotMatch(html, /explore.noParticipation/);
});

it('renders Bout and Mission cards under one heading with their own badges', () => {
  const mission = {
    ...post,
    id: 'mission-one',
    boutContext: { role: 'MISSION', signalCount: 2 },
  };
  const html = fixture({ wide: true }).overview({
    participation: { ...page, items: [post, mission] },
  });
  assert.match(html, /data-badge="BOUT"/);
  assert.match(html, /data-badge="MISSION"/);
  assert.equal((html.match(/explore.discoverBouts/g) ?? []).length, 1);
  assert.doesNotMatch(html, /explore.discoverMissions/);
  assert.doesNotMatch(html, /explore.3DayPicks/);
});

it('renders all issue pages with continuous ranks, deduplicating rows and retaining each page resources', () => {
  const firstItems = Array.from({ length: 20 }, (_, index) => ({
    ...post,
    id: `issue-${index + 1}`,
    boutContext: undefined,
  }));
  const secondItems = [
    firstItems[19],
    ...Array.from({ length: 5 }, (_, index) => ({
      ...post,
      id: `issue-${index + 21}`,
      boutContext: undefined,
    })),
  ];
  const first = {
    ...page,
    items: firstItems,
    resources: {
      ...emptyPage.resources,
      filesById: { 'issue-20': { url: 'https://example.com/first-page.jpg' } },
    },
  };
  const second = {
    ...page,
    items: secondItems,
    nextCursor: null,
    resources: {
      ...emptyPage.resources,
      filesById: {
        'issue-20': { url: 'https://example.com/duplicate-wrong.jpg' },
        'issue-25': { url: 'https://example.com/second-page.jpg' },
      },
    },
  };
  const html = fixture({ query: { data: { pages: [first, second] } } }).issues({
    page: first,
  });
  assert.equal((html.match(/<a href=/g) ?? []).length, 25);
  assert.match(html, />25<\/span>/);
  assert.match(html, /first-page.jpg/);
  assert.match(html, /second-page.jpg/);
  assert.doesNotMatch(html, /duplicate-wrong.jpg/);
  assert.match(html, /data-continuation-count="25"/);
  assert.match(html, /explore.allIssuesLoaded/);
});

it('passes visibility to both list continuations and renders explicit completed text', () => {
  const issue = fixture().issues({ active: false });
  assert.match(issue, /data-continuation-count="1" data-active="false"/);
  assert.match(issue, /explore.allIssuesLoaded/);
  const participation = fixture().recruitment({ active: false });
  assert.match(participation, /data-continuation-count="1" data-active="false"/);
  assert.match(participation, /explore.allParticipationLoaded/);
});

it('keeps initial skeletons compact even though each page contains twenty posts', () => {
  const html = fixture({ wide: true, loading: true }).overview();
  assert.equal((html.match(/data-slot="skeleton"/g) ?? []).length, 24);
});

it('isolates issue and participation preloading by section, category, and viewer scope', () => {
  const test = fixture();
  test.issues();
  test.recruitment();
  test.issues({ category: 'ai' });
  test.issues({ scope: { viewerId: 'other', language: 'ja' } });
  assert.equal(new Set(test.continuationScopes).size, 4);
  assert.deepEqual(JSON.parse(test.continuationScopes[0]), [
    'explore',
    scope,
    { section: 'issues', category: 'crypto-economy' },
  ]);
  assert.deepEqual(JSON.parse(test.continuationScopes[1]), [
    'explore',
    scope,
    { section: 'participation', category: 'crypto-economy' },
  ]);
});
