import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useOutletContext,
  useRevalidator,
} from 'react-router';

import { userPostsLoader } from '~/.server/controllers/users/user-posts.controller';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import PostFeedList, {
  PostFeedError,
  PostFeedInitialError,
  PostFeedSkeleton,
} from '~/components/domain/post/post-feed-list';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import {
  postListKey,
  userPinnedPostsFilter,
  userPostsFilter,
} from '~/lib/posts/post-list';
import { jsonLdMeta } from '~/lib/seo/json-ld';
import { buildProfileSeoData } from '~/lib/seo/profile-seo';
import type { PublicUserProfile } from '~/lib/users/user-profile.types';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import type { Route } from './+types/user-posts';
import type { Route as ProfileRoute } from './+types/user-profile-layout';
import { UserPostsToolbar } from './components/user-posts-toolbar';

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  const parent = matches.find(
    (match) => match?.id === 'routes/pages/users/user-profile-layout',
  );
  const profile = parent?.loaderData as
    | ProfileRoute.ComponentProps['loaderData']
    | undefined;
  if (error || !loaderData || !profile) return [];
  const { author } = profile;
  if (loaderData.authorId !== author.id) return [];
  return jsonLdMeta(buildProfileSeoData(author, loaderData.scope.language).jsonLd);
};

export const loader = (args: Route.LoaderArgs) => userPostsLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});
export default function UserPostsPage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const { scope, posts, pins } = loaderData;
  const { author } = useOutletContext<{ author: PublicUserProfile }>();
  const root = useRootLoaderData();
  const client = useQueryClient();
  const revalidator = useRevalidator();
  const layout = usePostFeedView((state) => state.layout);
  const setLayout = usePostFeedView((state) => state.setLayout);
  const filters = userPostsFilter(author.id);
  const pinnedFilters = userPinnedPostsFilter(author.id);
  const matchesViewer =
    loaderData.authorId === author.id &&
    scope.viewerId === (root?.user?.id ?? null) &&
    scope.language === root?.lang;
  const reload = useCallback(() => {
    void client.invalidateQueries({
      queryKey: ['lists', 'posts', scope, { authorId: author.id }],
    });
    void revalidator.revalidate();
  }, [client, revalidator, scope, author.id]);
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const fallback = <PostFeedSkeleton layout={layout} />;
  return (
    <section
      aria-label={ui('profile.postsByValue_8587e', { p0: author.displayName })}
      className="mx-auto w-full space-y-6"
    >
      <UserPostsToolbar
        key={author.id}
        postCount={author.postCount}
        language={scope.language}
        layout={layout}
        onLayoutChange={setLayout}
      />
      {matchesViewer ? (
        <StreamedInfiniteListBoundary
          key={JSON.stringify([scope, author.id])}
          queryKey={postListKey(scope, filters)}
          page={posts}
          fallback={fallback}
          staleElement={<PostFeedError retry={reload} />}
          errorElement={
            <PostFeedInitialError scope={scope} filters={filters} reload={reload} />
          }
        >
          <StreamedInfiniteListBoundary
            queryKey={postListKey(scope, pinnedFilters)}
            page={pins}
            fallback={fallback}
            staleElement={<PostFeedError retry={reload} />}
            errorElement={
              <PostFeedInitialError
                scope={scope}
                filters={pinnedFilters}
                reload={reload}
              />
            }
          >
            <PostFeedList
              scope={scope}
              filters={filters}
              pinnedFilters={pinnedFilters}
              initialPage={posts}
              initialPinnedPage={pins}
              layout={layout}
              reload={reload}
              label={ui('profile.postsInValue_a3e8c', { p0: author.displayName })}
            />
          </StreamedInfiniteListBoundary>
        </StreamedInfiniteListBoundary>
      ) : (
        fallback
      )}
    </section>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const ui = useUiTranslation();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section className="mx-auto space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {missing
          ? ui('profile.weCouldnTFindThisUser_48510')
          : ui('profile.weCouldnTLoadThisProfile_7bf1e')}
      </h1>
      <p className="text-sm text-muted-foreground">
        {missing
          ? ui('profile.checkTheAddressOrFindAnotherPostOnTheHome_33ac9')
          : ui('profile.pleaseTryAgainShortly_64726')}
      </p>
      <Link to="/" className="inline-block text-sm font-medium text-brand">
        {ui('profile.goHome_189b8')}
      </Link>
    </section>
  );
}
