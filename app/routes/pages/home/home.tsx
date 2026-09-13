import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import {
  type HeadersFunction,
  type ShouldRevalidateFunction,
  useRevalidator,
  useRouteLoaderData,
} from 'react-router';

import { homeLoader } from '~/.server/controllers/home/home.controller';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import { loadCachedList } from '~/lib/lists/cached-list-loader';
import { homePostsKey } from '~/lib/posts/home-posts.types';
import {
  consumeHomePostsReload,
  forceHomePostsReload,
} from '~/lib/posts/home-posts-cache';
import { getQueryClient } from '~/lib/query-client';
import type { loader as rootLoader } from '~/root';

import type { Route } from './+types/home';
import { HomeFeedToolbar } from './components/home-feed-toolbar';
import HomePostsList, {
  HomePostsError,
  HomePostsInitialError,
  HomePostsSkeleton,
} from './components/home-posts-list';
import { useHomeFeedView } from './components/use-home-feed-view';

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

export async function clientLoader({ serverLoader, request }: Route.ClientLoaderArgs) {
  const client = getQueryClient();
  const result = await loadCachedList({
    client,
    request,
    queryKey: homePostsKey,
    force: consumeHomePostsReload(client),
    serverLoader: async () => {
      const { scope, posts } = await serverLoader();
      return { scope, page: posts };
    },
  });
  return { scope: result.scope, posts: result.page, generation: result.generation };
}

export default function HomePage({ loaderData }: Route.ComponentProps) {
  const client = useQueryClient();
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
    (root.user?.id ?? null) === scope.viewerId &&
    root.lang === scope.language &&
    (root.ssrTheme ?? 'dark') === scope.theme;
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const generation = 'generation' in loaderData ? loaderData.generation : undefined;
  return (
    <section aria-label="홈 피드" className="mx-auto w-full space-y-6">
      <HomeFeedToolbar layout={layout} onLayoutChange={setLayout} />
      {matchesViewer ? (
        <StreamedInfiniteListBoundary
          key={JSON.stringify(scope)}
          queryKey={homePostsKey(scope)}
          page={loaderData.posts}
          generation={generation}
          fallback={<HomePostsSkeleton layout={layout} />}
          staleElement={
            <HomePostsError retry={reload} loading={revalidator.state !== 'idle'} />
          }
          errorElement={<HomePostsInitialError scope={scope} reload={reload} />}
        >
          <HomePostsList scope={scope} reload={reload} layout={layout} />
        </StreamedInfiniteListBoundary>
      ) : (
        <HomePostsSkeleton layout={layout} />
      )}
    </section>
  );
}
