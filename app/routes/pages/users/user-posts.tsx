import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useRevalidator,
} from 'react-router';

import { userPostsLoader } from '~/.server/controllers/users/user-posts.controller';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import PostFeedList, {
  PostFeedError,
  PostFeedInitialError,
  PostFeedSkeleton,
} from '~/components/domain/post/post-feed-list';
import { EditProfileDialog } from '~/components/domain/user/edit-profile-dialog';
import { UserProfileHeader } from '~/components/domain/user/user-profile-header';
import { UserProfileMoreMenu } from '~/components/domain/user/user-profile-more-menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  postListKey,
  userPinnedPostsFilter,
  userPostsFilter,
} from '~/lib/posts/post-list';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import type { Route } from './+types/user-posts';
import { UserPostsToolbar } from './components/user-posts-toolbar';

export const loader = (args: Route.LoaderArgs) => userPostsLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});
export const meta: Route.MetaFunction = ({ loaderData }) => [
  {
    title: loaderData?.author
      ? `${loaderData.author.displayName} (@${loaderData.author.handle}) | Boutlet`
      : '사용자를 찾을 수 없어요 | Boutlet',
  },
];

export default function UserPostsPage({ loaderData }: Route.ComponentProps) {
  const { author, scope, posts, pins } = loaderData;
  const root = useRootLoaderData();
  const client = useQueryClient();
  const revalidator = useRevalidator();
  const layout = usePostFeedView((state) => state.layout);
  const setLayout = usePostFeedView((state) => state.setLayout);
  const [editOpen, setEditOpen] = useState(false);
  const own = !!root?.user && root.user.id === author.id;
  const filters = userPostsFilter(author.id);
  const pinnedFilters = userPinnedPostsFilter(author.id);
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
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
      aria-label={`${author.displayName}의 포스트`}
      className="mx-auto w-full space-y-6"
    >
      <div className="-mx-4 border-b border-border-subtle px-4 pb-6 t:-mx-6 t:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <UserProfileHeader
            profile={author}
            onEdit={own ? () => setEditOpen(true) : undefined}
            moreMenu={
              own && root?.user ? (
                <UserProfileMoreMenu
                  key={`${root.user.id}:${root.user.handle}`}
                  user={root.user}
                />
              ) : undefined
            }
          />
        </div>
      </div>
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
              layout={layout}
              reload={reload}
              label={`${author.displayName}의 포스트 목록`}
            />
          </StreamedInfiniteListBoundary>
        </StreamedInfiniteListBoundary>
      ) : (
        fallback
      )}
      {own && (
        <EditProfileDialog
          key={`${author.id}:${editOpen}`}
          profile={author}
          open={editOpen}
          onOpenChange={setEditOpen}
        />
      )}
    </section>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section className="mx-auto space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {missing ? '사용자를 찾을 수 없어요.' : '유저 페이지를 불러오지 못했어요.'}
      </h1>
      <p className="text-sm text-muted-foreground">
        {missing
          ? '주소를 확인하거나 홈에서 다른 포스트를 살펴보세요.'
          : '잠시 후 다시 시도해주세요.'}
      </p>
      <Link to="/" className="inline-block text-sm font-medium text-brand">
        홈으로 이동
      </Link>
    </section>
  );
}
