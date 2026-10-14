import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { type HeadersFunction, useRevalidator } from 'react-router';

import { bookmarksLoader } from '~/.server/controllers/bookmarks/bookmarks.controller';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import PostFeedList, {
  PostFeedError,
  PostFeedInitialError,
  PostFeedSkeleton,
} from '~/components/domain/post/post-feed-list';
import { BookmarkIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { BOOKMARK_POSTS_FILTER, postListKey } from '~/lib/posts/post-list';
import { openLoginDialog } from '~/stores/use-login-dialog-store';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import type { Route } from './+types/bookmarks';
import { BookmarksToolbar } from './components/bookmarks-toolbar';

export const meta: Route.MetaFunction = () => [];

export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => bookmarksLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders }) => loaderHeaders;

export default function BookmarksPage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const { scope, posts } = loaderData;
  const root = useRootLoaderData();
  const client = useQueryClient();
  const revalidator = useRevalidator();
  const layout = usePostFeedView((state) => state.layout);
  const setLayout = usePostFeedView((state) => state.setLayout);
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  const reload = useCallback(() => {
    void client.invalidateQueries({
      queryKey: postListKey(scope, BOOKMARK_POSTS_FILTER),
    });
    void revalidator.revalidate();
  }, [client, revalidator, scope]);
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const fallback = <PostFeedSkeleton layout={layout} />;
  return (
    <section
      aria-label={ui('shared.bookmarks_7a910')}
      className="mx-auto w-full space-y-6"
    >
      <PageSeo
        title={ui('shared.bookmarksMetaTitle')}
        description={ui('shared.bookmarksMetaDescription')}
        locale={scope.language}
        robots="noindex,nofollow"
      />
      <h1 className="sr-only">{ui('shared.bookmarks_7a910')}</h1>
      {matchesViewer && scope.viewerId && (
        <BookmarksToolbar
          key={JSON.stringify(scope)}
          scope={scope}
          layout={layout}
          onLayoutChange={setLayout}
        />
      )}
      {!root?.user ? (
        <div className="flex flex-col items-center gap-4 py-20 text-center">
          <BookmarkIcon className="size-9 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {ui('shared.logInToSeeYourBookmarks_b5f58')}
          </p>
          <Button onClick={() => openLoginDialog()}>{ui('shared.logIn_e225a')}</Button>
        </div>
      ) : matchesViewer && scope.viewerId ? (
        <StreamedInfiniteListBoundary
          key={JSON.stringify(scope)}
          queryKey={postListKey(scope, BOOKMARK_POSTS_FILTER)}
          page={posts}
          fallback={fallback}
          staleElement={<PostFeedError retry={reload} />}
          errorElement={
            <PostFeedInitialError
              scope={scope}
              filters={BOOKMARK_POSTS_FILTER}
              reload={reload}
            />
          }
        >
          <PostFeedList
            scope={scope}
            filters={BOOKMARK_POSTS_FILTER}
            initialPage={posts}
            layout={layout}
            reload={reload}
            label={ui('shared.bookmarkedPosts_55955')}
            emptyMessage={
              <>
                <span className="block">
                  {ui('shared.youHavenTBookmarkedAnyPostsYet_d8c11')}
                </span>
                <span className="mt-1 block">
                  {ui('shared.bookmarkPostsYouDLikeToComeBackToAnd_49888')}
                </span>
              </>
            }
            allowPin={false}
          />
        </StreamedInfiniteListBoundary>
      ) : (
        fallback
      )}
    </section>
  );
}
