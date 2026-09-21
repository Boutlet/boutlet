import { hashKey, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { type RefObject, useCallback, useLayoutEffect, useState } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useNavigationType,
  useRevalidator,
  useRouteError,
} from 'react-router';

import { postLoader } from '~/.server/controllers/post/post.controller';
import type { SafePost } from '~/common/types/data.types';
import { PostCommentsProvider } from '~/components/domain/post/comments';
import { usePostCommentsContent } from '~/components/domain/post/comments/post-comments-context';
import { PostCommentsSection } from '~/components/domain/post/comments/post-comments-section';
import { StreamedPostComments } from '~/components/domain/post/comments/streamed-post-comments';
import { PostItem, PostReactionMenuProvider } from '~/components/domain/post/post-item';
import { Button } from '~/components/ui/primitives/button';
import { useListScrollRestoration } from '~/hooks/use-list-scroll-restoration';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  getListSession,
  isListGenerationCurrent,
  setListSession,
} from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import {
  postDetailKey,
  postDetailOptions,
  PostDetailUnavailableError,
} from '~/lib/posts/post-detail';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { getQueryClient } from '~/lib/query-client';
import type { SidePanelRouteHandle } from '~/routes/layouts/components/side-panel/side-panel-context';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import type { Route } from './+types/post';
import { PostBackToolbar } from './components/post-back-toolbar';
import { PostSidePanel } from './components/post-side-panel';

export const handle = { sidePanel: 'page' } satisfies SidePanelRouteHandle;

export const loader = (args: Route.LoaderArgs) => postLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders }) => loaderHeaders;
export async function clientLoader({
  serverLoader,
  request,
  params,
}: Route.ClientLoaderArgs) {
  const client = getQueryClient();
  const { session, generation } = getListSession(client);
  const postId = params.postId!;
  const authorHandle =
    'handle' in params && typeof params.handle === 'string' ? params.handle : undefined;
  const cached = session
    ? client.getQueryData<InfiniteListData<SafePost, HomePostsPage['resources']>>(
        postDetailKey(session, postId),
      )
    : undefined;
  if (
    session &&
    cached?.pages[0]?.items[0] &&
    (!authorHandle || cached.pages[0].items[0]?.author?.handle === authorHandle)
  )
    return {
      scope: session,
      postId,
      page: cached.pages[0],
      comments: undefined,
      generation,
    };
  const result = await serverLoader();
  void result.comments.catch(() => undefined);
  request.signal.throwIfAborted();
  if (!isListGenerationCurrent(client, generation))
    throw new Response('계정 정보가 변경되었습니다.', { status: 409 });
  setListSession(client, result.scope);
  return { ...result, generation: getListSession(client).generation };
}
export default function PostPage({ loaderData }: Route.ComponentProps) {
  const root = useRootLoaderData();
  const revalidator = useRevalidator();
  const client = useQueryClient();
  const { scope } = loaderData;
  const matches =
    (root?.user?.id ?? null) === scope.viewerId &&
    root?.lang === scope.language &&
    isListGenerationCurrent(
      client,
      'generation' in loaderData ? loaderData.generation : undefined,
    );
  if (!matches)
    return (
      <div role="status" className="py-10 text-center">
        <p>계정 또는 설정 정보가 변경되었습니다.</p>
        <Button onClick={() => void revalidator.revalidate()}>다시 불러오기</Button>
      </div>
    );
  return (
    <PostDetailContent
      key={JSON.stringify([scope, loaderData.postId])}
      data={loaderData}
    />
  );
}
function PostDetailContent({ data }: { data: Route.ComponentProps['loaderData'] }) {
  const client = useQueryClient();
  const root = useRootLoaderData();
  const { scope, postId } = data;
  const query = useInfiniteQuery({
    ...postDetailOptions(client, scope, postId),
    refetchOnMount: true,
    initialData: () => ({ pages: [data.page], pageParams: [null] }),
    initialDataUpdatedAt: data.page.fetchedAt,
  });
  const page = query.data.pages[0];
  const post = page.items[0];
  const navigationType = useNavigationType();
  const [composeRequest, setComposeRequest] = useState(0);
  const [scrollState, setScrollState] = useState<DetailScrollState>({
    ready: false,
    itemCount: 1,
  });
  const updateScrollState = useCallback((next: DetailScrollState) => {
    setScrollState((previous) =>
      previous.ready === next.ready && previous.itemCount === next.itemCount
        ? previous
        : next,
    );
  }, []);
  const scrollElement = useRootScrollStore((state) => state.rootEl);
  const { viewStore, registerExposure } = usePostViews(scrollElement);
  const listRef = useListScrollRestoration({
    queryKey: postDetailKey(scope, postId),
    scopeKey: hashKey([scope.viewerId]),
    ready: navigationType !== 'POP' || scrollState.ready,
    itemCount: scrollState.itemCount,
    viewKey: 'detail',
  });
  if (
    !post ||
    query.error instanceof PostDetailUnavailableError ||
    query.error instanceof ListScopeChangedError
  )
    return (
      <div role="alert" className="py-10 text-center">
        <p>
          {post ? query.error.message : '삭제되었거나 더 이상 볼 수 없는 포스트예요.'}
        </p>
        <Link to="/" className="text-primary">
          홈으로 돌아가기
        </Link>
      </div>
    );
  return (
    <div
      ref={listRef}
      data-post-detail
      // Fill the viewport below main's responsive top padding, and grow for long posts.
      className="mx-auto flex min-h-[calc(100dvh-1rem)] w-full max-w-3xl flex-col t:min-h-[calc(100dvh-1.5rem)]"
    >
      <PostSidePanel
        post={post}
        scope={scope}
        resources={page.resources}
        contentRef={listRef}
      />
      <PostBackToolbar className="hidden t:block" />
      {query.isRefetchError && (
        <div role="alert" className="mb-4 text-sm text-muted-foreground">
          포스트를 갱신하지 못했습니다.{' '}
          <Button size="sm" appearance="ghost" onClick={() => void query.refetch()}>
            다시 시도
          </Button>
        </div>
      )}
      <PostReactionMenuProvider>
        <div className="-mx-4 w-[calc(100%+2rem)] t:mx-0 t:w-full">
          <PostItem
            post={post}
            scope={scope}
            language={scope.language}
            resources={page.resources}
            presentation="article"
            expanded
            onExpandedChange={() => undefined}
            viewStore={viewStore}
            registerExposure={registerExposure}
            refreshFiles={() => refreshCachedPostFiles(client, scope, postId)}
            onCommentClick={() => setComposeRequest((value) => value + 1)}
          />
        </div>
      </PostReactionMenuProvider>
      <StreamedPostComments scope={scope} postId={postId} page={data.comments}>
        {(initialPage) => (
          <PostCommentsProvider
            postId={postId}
            scope={scope}
            viewer={root?.user ?? null}
            postAuthorId={post.authorId}
            initialPage={initialPage}
          >
            <PostDetailComments
              composeRequest={composeRequest}
              containerRef={listRef}
              onScrollStateChange={updateScrollState}
            />
          </PostCommentsProvider>
        )}
      </StreamedPostComments>
    </div>
  );
}
type DetailScrollState = { ready: boolean; itemCount: number };

/** Start POP restoration after streamed/REST comments have actual DOM geometry. */
function PostDetailComments({
  composeRequest,
  containerRef,
  onScrollStateChange,
}: {
  composeRequest: number;
  containerRef: RefObject<HTMLDivElement | null>;
  onScrollStateChange: (state: DetailScrollState) => void;
}) {
  const { data } = usePostCommentsContent();
  const ready = data.status === 'success' || data.status === 'error';
  useLayoutEffect(() => {
    let observer: MutationObserver | undefined;
    let frame = 0;
    const connect = () => {
      const container = containerRef.current;
      if (!container) return;
      const measure = () =>
        onScrollStateChange({
          ready,
          itemCount: container.querySelectorAll('[data-list-item-id]').length,
        });
      measure();
      // Reply expansion and pagination can commit below this component without
      // changing its props. Count only the items actually rendered in the page.
      observer = new MutationObserver(measure);
      observer.observe(container, { childList: true, subtree: true });
    };
    if (containerRef.current) connect();
    else frame = requestAnimationFrame(connect);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [containerRef, onScrollStateChange, ready]);
  return <PostCommentsSection composeRequest={composeRequest} />;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <div role="alert" className="mx-auto space-y-4 py-16 text-center">
      <p>
        {missing
          ? '포스트를 찾을 수 없거나 접근할 수 없습니다.'
          : '포스트를 불러오지 못했습니다.'}
      </p>
      <Link to="/" className="text-primary text-sm">
        홈으로 돌아가기
      </Link>
    </div>
  );
}
