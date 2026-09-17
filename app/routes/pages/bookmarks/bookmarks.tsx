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
import { PageSeo } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { BOOKMARK_POSTS_FILTER, postListKey } from '~/lib/posts/post-list';
import { openLoginDialog } from '~/stores/use-login-dialog-store';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import type { Route } from './+types/bookmarks';
import { BookmarksToolbar } from './components/bookmarks-toolbar';

export const loader = (args: Route.LoaderArgs) => bookmarksLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders }) => loaderHeaders;

export default function BookmarksPage({ loaderData }: Route.ComponentProps) {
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
    <section aria-label="북마크" className="mx-auto w-full space-y-6">
      <PageSeo
        title="북마크"
        description="다시 보고 싶은 포스트는 북마크해두면 쉽게 찾을 수 있어요."
        locale={scope.language}
        robots="noindex,nofollow"
      />
      <h1 className="sr-only">북마크</h1>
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
            북마크를 확인하려면 로그인해주세요.
          </p>
          <Button onClick={() => openLoginDialog()}>로그인</Button>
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
            layout={layout}
            reload={reload}
            label="북마크한 포스트 목록"
            emptyMessage={
              <>
                <span className="block">아직 북마크한 포스트가 없어요.</span>
                <span className="mt-1 block">
                  다시 보고 싶은 포스트는 북마크해두면 쉽게 찾을 수 있어요.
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
