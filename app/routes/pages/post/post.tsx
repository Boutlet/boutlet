import {
  hashKey,
  isServer,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  type ShouldRevalidateFunction,
  useNavigationType,
  useParams,
  useRevalidator,
  useRouteError,
} from 'react-router';

import { postLoader } from '~/.server/controllers/post/post.controller';
import type { SafePost } from '~/common/types/data.types';
import {
  getPostLocalization,
  resolvePostLocaleRoute,
} from '~/common/utils/post-localization';
import { PostCommentsProvider } from '~/components/domain/post/comments';
import { usePostCommentsContent } from '~/components/domain/post/comments/post-comments-context';
import { PostCommentsSection } from '~/components/domain/post/comments/post-comments-section';
import { StreamedPostComments } from '~/components/domain/post/comments/streamed-post-comments';
import { PostItem, PostReactionMenuProvider } from '~/components/domain/post/post-item';
import { PostSeo } from '~/components/domain/post/post-seo';
import { PostPaywallAnchorContext } from '~/components/domain/post/renderer/components/post-paywall-anchor-context';
import { type PageSeoRouteHandle, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import { useListScrollRestoration } from '~/hooks/use-list-scroll-restoration';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiText, useUiTranslation } from '~/lib/i18n';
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
  consumePostDetailReload,
  forcePostDetailReload,
  postDetailKey,
  postDetailOptions,
  PostDetailUnavailableError,
} from '~/lib/posts/post-detail';
import { validateCachedPostDetailLocale } from '~/lib/posts/post-detail-locale';
import { isParticipationSource } from '~/lib/posts/post-participations';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { getQueryClient } from '~/lib/query-client';
import { getPostRouteSeo } from '~/lib/seo/post-route-seo';
import type { SidePanelRouteHandle } from '~/routes/layouts/components/side-panel/side-panel-context';
import { PostDetailTranslationViewProvider } from '~/stores/post-detail-translation-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import type { Route } from './+types/post';
import { PostBackToolbar } from './components/post-back-toolbar';
import { PostParticipations } from './components/post-participations';
import { PostSidePanel } from './components/post-side-panel';
import { usePostPaywallAnchor } from './components/use-post-paywall-anchor';

export const handle = {
  ...pageSeoRouteHandle,
  sidePanel: 'page',
  postSeo: true,
} satisfies SidePanelRouteHandle & PageSeoRouteHandle & { postSeo: true };

export const meta: Route.MetaFunction = ({ loaderData, params, matches, error }) => {
  if (error || !loaderData) return [];
  const root = matches.find((match) => match.id === 'root')?.loaderData;
  const seo = getPostRouteSeo({
    data: loaderData,
    urlLanguage: params.lang,
    root: root as Parameters<typeof getPostRouteSeo>[0]['root'],
    client: isServer ? undefined : getQueryClient(),
  });
  return seo?.jsonLd ? [{ 'script:ld+json': seo.jsonLd }] : [];
};

export const loader = (args: Route.LoaderArgs) => postLoader(args);

export const headers: HeadersFunction = ({ loaderHeaders }) => loaderHeaders;

export const shouldRevalidate: ShouldRevalidateFunction = ({
  formMethod,
  defaultShouldRevalidate,
}) => {
  if (formMethod && formMethod.toUpperCase() !== 'GET')
    forcePostDetailReload(getQueryClient());
  return defaultShouldRevalidate;
};

export async function clientLoader({
  serverLoader,
  request,
  params,
}: Route.ClientLoaderArgs) {
  const client = getQueryClient();
  const { session, generation } = getListSession(client);
  const postId = params.postId!;
  // The cache scope describes the viewer and global UI preference. A post's
  // explicit content language is validated separately and does not change it.
  const scopedSession = session;
  const force = consumePostDetailReload(client);
  const cached =
    !force &&
    scopedSession &&
    !client.getQueryState(postDetailKey(scopedSession, postId))?.isInvalidated
      ? client.getQueryData<InfiniteListData<SafePost, HomePostsPage['resources']>>(
          postDetailKey(scopedSession, postId),
        )
      : undefined;
  if (scopedSession && cached?.pages[0]?.items[0]) {
    const page = cached.pages[0];
    const locale = validateCachedPostDetailLocale({
      page,
      postId,
      requestedLocale: params.lang,
    });
    // The server validates redirects and unavailable locales from a fresh snapshot.
    if (locale)
      return {
        scope: scopedSession,
        postId,
        page,
        comments: undefined,
        participations: undefined,
        generation,
        contentLanguage: locale.contentLanguage,
      };
  }
  const result = await serverLoader();
  void result.comments.catch(() => undefined);
  void result.participations?.catch(() => undefined);
  request.signal.throwIfAborted();
  if (!isListGenerationCurrent(client, generation))
    throw new Response(uiText('posts.yourAccountDetailsHaveChanged_d2fb5'), {
      status: 409,
    });
  setListSession(client, result.scope);
  return { ...result, generation: getListSession(client).generation };
}

export default function PostPage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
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
  const reload = useCallback(() => {
    forcePostDetailReload(client);
    void revalidator.revalidate();
  }, [client, revalidator]);
  useEffect(() => {
    if (!matches && revalidator.state === 'idle') reload();
  }, [matches, revalidator.state, reload]);
  if (!matches)
    return (
      <div role="status" className="py-10 text-center">
        <p>{ui('posts.yourAccountOrSettingsHaveChanged_61b31')}</p>
        <Button onClick={reload}>{ui('posts.reload_ad8db')}</Button>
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
  const ui = useUiTranslation();
  const client = useQueryClient();
  const root = useRootLoaderData();
  const { lang: urlLanguage } = useParams();
  const { scope, postId } = data;
  const query = useInfiniteQuery({
    ...postDetailOptions(client, scope, postId),
    refetchOnMount: true,
    initialData: () => ({ pages: [data.page], pageParams: [null] }),
    initialDataUpdatedAt: data.page.fetchedAt,
  });
  const page = query.data.pages[0];
  const post = page.items[0];
  const localization = post
    ? getPostLocalization(post, {
        paywallsByKey: {
          ...page.resources.lockedPaywallsByPostId[postId],
          ...page.resources.paywallsByPostId[postId],
        },
        now: page.fetchedAt,
      })
    : null;
  const localePolicy = localization
    ? resolvePostLocaleRoute({
        postId,
        requestedLocale: urlLanguage,
        localization,
      })
    : null;
  const contentLanguage = localePolicy
    ? localePolicy.contentLocale
    : data.contentLanguage;
  const revalidator = useRevalidator();
  const checkedLocaleSnapshot = useRef<string | null>(null);
  const localeNotFound = localePolicy?.notFound;
  const localeRedirect = localePolicy?.redirect?.path;
  useEffect(() => {
    if (!localeNotFound && !localeRedirect) {
      checkedLocaleSnapshot.current = null;
      return;
    }
    const snapshot = JSON.stringify([
      postId,
      urlLanguage,
      page.fetchedAt,
      localeRedirect,
      localeNotFound,
    ]);
    if (revalidator.state !== 'idle' || checkedLocaleSnapshot.current === snapshot)
      return;
    checkedLocaleSnapshot.current = snapshot;
    // An edit may invalidate a language route after loading. Validate each new
    // response snapshot once on the server, which owns the redirect or 404.
    forcePostDetailReload(client);
    void revalidator.revalidate();
  }, [
    client,
    localeNotFound,
    localeRedirect,
    page.fetchedAt,
    postId,
    revalidator,
    urlLanguage,
  ]);
  const navigationType = useNavigationType();
  const [composeRequest, setComposeRequest] = useState(0);
  const [participationsReady, setParticipationsReady] = useState(false);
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
    // Late participation streams can change the geometry above a saved comment.
    ready:
      navigationType !== 'POP' ||
      (scrollState.ready && (!isParticipationSource(post) || participationsReady)),
    itemCount: scrollState.itemCount,
    viewKey: 'detail',
  });
  usePostPaywallAnchor(listRef, postId);
  if (
    !post ||
    query.error instanceof PostDetailUnavailableError ||
    query.error instanceof ListScopeChangedError
  )
    return (
      <div role="alert" className="py-10 text-center">
        <p>
          {post
            ? query.error.message
            : ui('posts.thisPostWasDeletedOrIsNoLongerAvailable_9d640')}
        </p>
        <Link to="/" className="text-primary">
          {ui('posts.backToHome_3614f')}
        </Link>
      </div>
    );
  return (
    <PostDetailTranslationViewProvider
      key={JSON.stringify([postId, contentLanguage, urlLanguage])}
      postId={postId}
    >
      <div
        ref={listRef}
        data-post-detail
        // Fill the viewport below main's responsive top padding, and grow for long posts.
        className="mx-auto flex min-h-[calc(100dvh-1rem)] w-full max-w-3xl flex-col t:min-h-[calc(100dvh-1.5rem)]"
      >
        <PostSeo
          post={post}
          filesById={page.resources.filesById}
          paywallsByKey={page.resources.paywallsByPostId[post.id]}
          lockedPaywallsByKey={page.resources.lockedPaywallsByPostId[post.id]}
          evaluatedAt={page.fetchedAt}
          language={scope.language}
          urlLanguage={urlLanguage}
        />
        <PostSidePanel
          post={post}
          scope={scope}
          resources={page.resources}
          contentRef={listRef}
          contentLanguage={contentLanguage}
        />
        <div data-desktop-post-back>
          <PostBackToolbar headerBack className="hidden d:block" />
        </div>
        {query.isRefetchError && (
          <div role="alert" className="mb-4 text-sm text-muted-foreground">
            {ui('posts.weCouldnTRefreshThisPost_a9f99')}{' '}
            <Button size="sm" appearance="ghost" onClick={() => void query.refetch()}>
              {ui('posts.tryAgain_0c767')}
            </Button>
          </div>
        )}
        <PostReactionMenuProvider>
          <div className="-mx-4 w-[calc(100%+2rem)] t:mx-0 t:w-full">
            <PostPaywallAnchorContext value={postId}>
              <PostItem
                post={post}
                scope={scope}
                language={contentLanguage ?? ''}
                resources={page.resources}
                presentation="article"
                seoSnapshotAt={page.fetchedAt}
                expanded
                onExpandedChange={() => undefined}
                viewStore={viewStore}
                registerExposure={registerExposure}
                refreshFiles={() => refreshCachedPostFiles(client, scope, postId)}
                onCommentClick={() => setComposeRequest((value) => value + 1)}
              />
            </PostPaywallAnchorContext>
          </div>
        </PostReactionMenuProvider>
        <PostParticipations
          post={post}
          scope={scope}
          page={data.participations}
          generation={'generation' in data ? data.generation : undefined}
          onReadyChange={setParticipationsReady}
        />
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
    </PostDetailTranslationViewProvider>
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
  const ui = useUiTranslation();
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <div role="alert" className="mx-auto space-y-4 py-16 text-center">
      <p>
        {missing
          ? ui('posts.thisPostCouldnTBeFoundOrIsnTAvailable_fe321')
          : ui('posts.weCouldnTLoadThisPost_600e2')}
      </p>
      <Link to="/" className="text-primary text-sm">
        {ui('posts.backToHome_3614f')}
      </Link>
    </div>
  );
}
