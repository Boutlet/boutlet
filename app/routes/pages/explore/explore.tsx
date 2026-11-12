import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import {
  type HeadersFunction,
  useLocation,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import { exploreLoader } from '~/.server/controllers/explore/explore.controller';
import { PostFeedSkeleton } from '~/components/domain/post/post-feed-list';
import {
  PageSeo,
  type PageSeoRouteHandle,
  pageSeoRouteHandle,
} from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { EXPLORE_CATEGORIES, type ExploreCategory } from '~/lib/explore/explore.types';
import {
  getExploreParams,
  getExploreSearchSelection,
} from '~/lib/explore/explore-filters';
import { useUiTranslation } from '~/lib/i18n';
import { createUiTranslator, uiLanguage } from '~/lib/i18n/translate';
import {
  type DiscoveryFeedSelection,
  updateDiscoveryParams,
} from '~/lib/posts/discovery-posts';
import type { HomeFeedSort } from '~/lib/posts/home-posts.types';
import { buildPageJsonLd, jsonLdMeta } from '~/lib/seo/json-ld';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';
import type { SidePanelRouteHandle } from '~/routes/layouts/components/side-panel/side-panel-context';
import { HomeFeedToolbar } from '~/routes/pages/home/components/home-feed-toolbar';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import type { Route } from './+types/explore';
import { ExploreError, ExploreOverview } from './components/explore-overview';
import { ExploreSearchFeed } from './components/explore-search-feed';
import { ExploreSearchForm } from './components/explore-search-form';
import { ExploreSidePanel } from './components/explore-side-panel';

export const handle = {
  ...pageSeoRouteHandle,
  sidePanel: 'page',
} satisfies SidePanelRouteHandle & PageSeoRouteHandle;

export const meta: Route.MetaFunction = ({ loaderData, error, location }) => {
  if (error || !loaderData || loaderData.query) return [];
  const ui = createUiTranslator(loaderData.scope.language);
  return jsonLdMeta(
    buildPageJsonLd({
      url: getSitePageSeoUrl('/explore', location.pathname),
      name: ui('explore.metaTitle'),
      description: ui('explore.metaDescription'),
      language: uiLanguage(loaderData.scope.language),
      type: 'CollectionPage',
    }),
  );
};

export const loader = (args: Route.LoaderArgs) => exploreLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});

// const SUGGESTED_SEARCHES = ['AI', 'Web3', '프로젝트', '개발'];

export default function ExplorePage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const { scope, query } = loaderData;
  const root = useRootLoaderData();
  const client = useQueryClient();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const layout = usePostFeedView((state) => state.layout);
  const setLayout = usePostFeedView((state) => state.setLayout);
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  const changingFilters =
    navigation.state !== 'idle' && navigation.location?.pathname === location.pathname;
  const activeSearchParams = changingFilters
    ? new URLSearchParams(navigation.location.search)
    : searchParams;
  const pendingSearch = changingFilters ? getExploreParams(activeSearchParams) : null;
  const loading = !matchesViewer || changingFilters;
  const refreshing = revalidator.state !== 'idle';
  const reload = useCallback(() => {
    void client.invalidateQueries({ queryKey: ['lists', 'posts', scope] });
    void revalidator.revalidate();
  }, [client, revalidator, scope]);
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const changeCategory = (value: ExploreCategory) => {
    const params = new URLSearchParams();
    if (value !== 'all') params.set('category', value);
    setSearchParams(params, { preventScrollReset: true });
  };
  const searchFor = (value: string) => {
    const params = new URLSearchParams();
    if (value) params.set('q', value);
    setSearchParams(params);
  };
  const selection = getExploreSearchSelection(activeSearchParams);
  const changeSelection = (patch: Partial<DiscoveryFeedSelection>) => {
    setSearchParams(
      updateDiscoveryParams(activeSearchParams, { topic: selection.topic, ...patch }),
      {
        preventScrollReset: true,
      },
    );
  };
  const changeSort = (sort: HomeFeedSort) => changeSelection({ sort });
  const showSearch = pendingSearch ? !!pendingSearch.query : loaderData.mode === 'search';
  const sort =
    pendingSearch?.sort ??
    (loaderData.mode === 'search' ? loaderData.sort : 'recommended');

  return (
    <section
      aria-label={ui('explore.explore_f1357')}
      className="@container mx-auto min-w-0 space-y-8"
    >
      {matchesViewer && (
        <ExploreSidePanel
          key={JSON.stringify(scope)}
          scope={scope}
          authors={loaderData.authors}
        />
      )}
      <PageSeo
        title={ui('explore.metaTitle')}
        description={ui('explore.metaDescription')}
        locale={scope.language}
        canonicalUrl={getSitePageSeoUrl('/explore', location.pathname)}
        robots={query ? 'noindex,follow' : undefined}
      />
      <div className="space-y-4">
        <ExploreSearchForm
          key={JSON.stringify([location.key, query])}
          query={query}
          viewerId={root?.user?.id ?? null}
          sort={sort}
          loading={changingFilters}
        />
        {showSearch ? (
          <div className="flex flex-wrap items-center gap-2 px-1 text-sm text-muted-foreground">
            <p className="min-w-0 wrap-anywhere" role="status">
              <span className="font-medium text-foreground">
                “{pendingSearch?.query ?? query}”
              </span>{' '}
              {ui('explore.searchResults_953ee')}
            </p>
            <Button
              type="button"
              appearance="ghost"
              tone="neutral"
              size="sm"
              className="shrink-0"
              onClick={() => searchFor('')}
            >
              <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {ui('explore.reset_ff75b')}
            </Button>
          </div>
        ) : // <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-muted-foreground sm:text-sm">
        //   <span>추천 검색</span>
        //   {SUGGESTED_SEARCHES.map((keyword) => (
        //     <button
        //       key={keyword}
        //       type="button"
        //       onClick={() => searchFor(keyword)}
        //       className="rounded-sm py-1 outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
        //     >
        //       {keyword}
        //     </button>
        //   ))}
        // </div>
        null}
      </div>
      {showSearch ? (
        <section
          aria-label={ui('explore.postSearchResults_a016f')}
          className="space-y-6"
          aria-busy={loading || undefined}
        >
          <HomeFeedToolbar
            layout={layout}
            onLayoutChange={setLayout}
            sort={sort}
            onSortChange={changeSort}
            selection={selection}
            filterTopics={EXPLORE_CATEGORIES}
            onSelectionChange={changeSelection}
          />
          {loading || loaderData.mode !== 'search' ? (
            <PostFeedSkeleton layout={layout} />
          ) : (
            <ExploreSearchFeed
              key={JSON.stringify([scope, query, loaderData.filters])}
              data={loaderData}
              layout={layout}
              reload={reload}
            />
          )}
        </section>
      ) : loaderData.mode === 'browse' ? (
        <ExploreOverview
          data={loaderData}
          selectedCategory={pendingSearch?.category}
          loading={loading}
          refreshing={refreshing}
          reload={reload}
          changeCategory={changeCategory}
        />
      ) : (
        <PostFeedSkeleton layout={layout} />
      )}
    </section>
  );
}

export function ErrorBoundary() {
  const ui = useUiTranslation();
  const revalidator = useRevalidator();
  return (
    <section aria-label={ui('explore.explore_f1357')} className="py-12">
      <ExploreError
        reload={() => void revalidator.revalidate()}
        loading={revalidator.state !== 'idle'}
      />
    </section>
  );
}
