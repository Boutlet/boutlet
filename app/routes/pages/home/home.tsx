import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import {
  type HeadersFunction,
  type ShouldRevalidateFunction,
  useLocation,
  useNavigation,
  useRevalidator,
  useRouteLoaderData,
  useSearchParams,
} from 'react-router';

import { homeLoader } from '~/.server/controllers/home/home.controller';
import { resolveHomeLocaleRoute } from '~/common/utils/site-home-locale';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { useUiTranslation } from '~/lib/i18n';
import { finalizeHomeClientRedirect } from '~/lib/i18n/home-locale-redirect';
import { uiLanguage } from '~/lib/i18n/translate';
import { loadCachedList } from '~/lib/lists/cached-list-loader';
import {
  type DiscoveryFeedSelection,
  getDiscoverySelection,
  updateDiscoveryParams,
} from '~/lib/posts/discovery-posts';
import {
  type HomeFeedSort,
  homePostsFilter,
  homePostsKey,
} from '~/lib/posts/home-posts.types';
import {
  consumeHomePostsReload,
  forceHomePostsReload,
} from '~/lib/posts/home-posts-cache';
import { getQueryClient } from '~/lib/query-client';
import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';
import { buildPageJsonLd, jsonLdMeta } from '~/lib/seo/json-ld';
import type { loader as rootLoader } from '~/root';

import type { Route as RootRoute } from '../../../+types/root';
import type { Route } from './+types/home';
import { HomeFeedToolbar } from './components/home-feed-toolbar';
import HomePostsList, {
  HomePostsError,
  HomePostsInitialError,
  HomePostsSkeleton,
} from './components/home-posts-list';
import { useHomeFeedView } from './components/use-home-feed-view';

export const handle = pageSeoRouteHandle;
export const meta: Route.MetaFunction = ({ loaderData, matches, error, location }) => {
  const root = matches.find((match) => match?.id === 'root')?.loaderData as
    | RootRoute.ComponentProps['loaderData']
    | undefined;
  if (error || !loaderData || !root) return [];
  return jsonLdMeta(
    buildPageJsonLd({
      url: new URL(location.pathname, BOUTLET_SITE_ORIGIN).href,
      name: root.t.meta.title,
      description: root.t.meta.description,
      language: uiLanguage(root.lang),
      type: 'CollectionPage',
      includeApplications: true,
    }),
  );
};

export const loader = (args: Route.LoaderArgs) => homeLoader(args);

export const headers: HeadersFunction = ({ loaderHeaders }) => loaderHeaders;

export const shouldRevalidate: ShouldRevalidateFunction = ({
  formMethod,
  defaultShouldRevalidate,
}) => {
  if (formMethod && formMethod.toUpperCase() !== 'GET')
    forceHomePostsReload(getQueryClient());
  return defaultShouldRevalidate;
};

export async function clientLoader({
  serverLoader,
  request,
  url,
}: Route.ClientLoaderArgs) {
  const requestUrl = url ?? new URL(request.url);
  // A cached list cannot turn the neutral entry/aliases into a second home page.
  // Let the server choose from its signed preference, then retain client-only fragments.
  if (resolveHomeLocaleRoute(requestUrl.pathname)?.redirect) {
    try {
      return await serverLoader();
    } catch (error) {
      throw finalizeHomeClientRedirect(
        error,
        requestUrl,
        typeof window !== 'undefined' ? new URL(window.location.href) : undefined,
      );
    }
  }
  const client = getQueryClient();
  const selection = getDiscoverySelection(requestUrl.searchParams);
  const { sort } = selection;
  const filters = homePostsFilter(sort, selection);
  const result = await loadCachedList({
    client,
    request,
    queryKey: (scope) => homePostsKey(scope, sort, selection),
    force: consumeHomePostsReload(client),
    serverLoader: async () => {
      const { scope, posts } = await serverLoader();
      return { scope, page: posts };
    },
  });
  return {
    scope: result.scope,
    sort,
    selection,
    filters,
    posts: result.page,
    generation: result.generation,
  };
}

export default function HomePage({ loaderData }: Route.ComponentProps) {
  const location = useLocation();
  const navigation = useNavigation();
  const ui = useUiTranslation();
  const client = useQueryClient();
  const { sort, selection, filters } = loaderData;
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSearchParams =
    navigation.state !== 'idle' && navigation.location?.pathname === location.pathname
      ? new URLSearchParams(navigation.location.search)
      : searchParams;
  const activeSelection = getDiscoverySelection(activeSearchParams);
  const layout = useHomeFeedView((state) => state.layout);
  const setLayout = useHomeFeedView((state) => state.setLayout);
  const root = useRouteLoaderData<typeof rootLoader>('root');
  const revalidator = useRevalidator();
  const reload = useCallback(() => {
    forceHomePostsReload(client);
    void revalidator.revalidate();
  }, [client, revalidator]);
  const scope = loaderData.scope;
  const matchesViewer =
    (root.user?.id ?? null) === scope.viewerId && root.lang === scope.language;
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const generation = 'generation' in loaderData ? loaderData.generation : undefined;
  const changeSelection = (patch: Partial<DiscoveryFeedSelection>) => {
    setSearchParams(updateDiscoveryParams(activeSearchParams, patch), {
      preventScrollReset: true,
    });
  };
  const changeSort = (sort: HomeFeedSort) => changeSelection({ sort });
  return (
    <section
      aria-label={ui('shared.homeFeed_ed71c')}
      className="mx-auto w-full space-y-6"
    >
      <PageSeo
        title={root.t.meta.title}
        description={root.t.meta.description}
        locale={root.lang}
        canonicalUrl={new URL(location.pathname, BOUTLET_SITE_ORIGIN).href}
      />
      <HomeFeedToolbar
        layout={layout}
        onLayoutChange={setLayout}
        sort={activeSelection.sort}
        onSortChange={changeSort}
        selection={activeSelection}
        onSelectionChange={changeSelection}
      />
      {matchesViewer ? (
        <StreamedInfiniteListBoundary
          key={JSON.stringify([scope, selection])}
          queryKey={homePostsKey(scope, sort, selection)}
          page={loaderData.posts}
          generation={generation}
          fallback={<HomePostsSkeleton layout={layout} />}
          staleElement={
            <HomePostsError retry={reload} loading={revalidator.state !== 'idle'} />
          }
          errorElement={
            <HomePostsInitialError scope={scope} filters={filters} reload={reload} />
          }
        >
          <HomePostsList
            scope={scope}
            filters={filters}
            initialPage={loaderData.posts}
            reload={reload}
            layout={layout}
          />
        </StreamedInfiniteListBoundary>
      ) : (
        <HomePostsSkeleton layout={layout} />
      )}
    </section>
  );
}
