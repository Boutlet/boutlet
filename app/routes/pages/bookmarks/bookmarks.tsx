import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { type HeadersFunction, useRevalidator } from 'react-router';

import { bookmarksLoader } from '~/.server/controllers/bookmarks/bookmarks.controller';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import { PostFeedLayoutToggle } from '~/components/domain/post/post-feed-layout-toggle';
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
        description="북마크한 포스트를 모아보세요."
        locale={scope.language}
        robots="noindex,nofollow"
      />
      <header className="flex items-center justify-between gap-3 border-b border-border-subtle px-3 pb-3">
        <h1 className="text-xl font-semibold tracking-tight">북마크</h1>
        {root?.user && (
          <PostFeedLayoutToggle layout={layout} onLayoutChange={setLayout} />
        )}
      </header>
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
            emptyMessage="아직 북마크한 포스트가 없어요."
            allowPin={false}
          />
        </StreamedInfiniteListBoundary>
      ) : (
        fallback
      )}
    </section>
  );
}
