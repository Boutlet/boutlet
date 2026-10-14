import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useLocation,
  useNavigation,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from 'react-router';

import { postConnectionsLoader } from '~/.server/controllers/post/post-connections.controller';
import { useNativeShell } from '~/components/domain/native-shell-provider';
import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import PostFeedList, {
  PostFeedError,
  PostFeedSkeleton,
} from '~/components/domain/post/post-feed-list';
import { PostQuotePreview } from '~/components/domain/post/post-item/components/post-quote-preview';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from '~/components/domain/post/post-item/utils/post-article-preview';
import { SignalIcon, ThreadIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { normalizeCount } from '~/lib/numbers/format-count';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import {
  getPostAuthorPresentation,
  getPostBoutContextPath,
} from '~/lib/posts/post-bout-presentation';
import {
  getPostConnectionsParams,
  PostConnectionsUnavailableError,
} from '~/lib/posts/post-connections';
import { getPostContinuation } from '~/lib/posts/post-continuation';
import { HomeFeedToolbar } from '~/routes/pages/home/components/home-feed-toolbar';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import { PostBackToolbar } from '../components/post-back-toolbar';
import type { Route } from './+types/post-connections';

export const handle = { ...pageSeoRouteHandle, mobileHeaderBack: 'post-source' };
export const meta: Route.MetaFunction = () => [];
export const loader = (args: Route.LoaderArgs) => postConnectionsLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});

type ConnectionsData = Route.ComponentProps['loaderData'];

export default function PostConnectionsPage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const shell = useNativeShell();
  const { scope, source, sourcePage, type, sort } = loaderData;
  const layout = usePostFeedView((state) => state.layout);
  const setLayout = usePostFeedView((state) => state.setLayout);
  const root = useRootLoaderData();
  const client = useQueryClient();
  const location = useLocation();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const [searchParams, setSearchParams] = useSearchParams();
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  const changingFilters =
    navigation.state !== 'idle' && navigation.location?.pathname === location.pathname;
  const pendingParams =
    changingFilters && navigation.location
      ? getPostConnectionsParams(new URLSearchParams(navigation.location.search))
      : null;
  const selectedType = pendingParams?.type ?? type;
  const reload = useCallback(() => {
    void client.invalidateQueries({ queryKey: ['lists', 'posts', scope] });
    void revalidator.revalidate();
  }, [client, revalidator, scope]);
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);

  const setFilter = (value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value === 'all') params.delete('type');
    else params.set('type', value);
    setSearchParams(params, { preventScrollReset: true });
  };
  const sourcePath = getPostBoutContextPath(source);
  const preview = getPostArticlePreview(source, scope.language);
  const count = normalizeCount(
    source.connectedPostCount ?? source.boutContext?.connectedPostCount,
  );
  const filters = [
    { value: 'all', label: ui('posts.connectionsAll') },
    ...(source.boutContext?.role === 'BOUT'
      ? [{ value: 'mission', label: ui('posts.boutRoleMission') }]
      : []),
    ...(['BOUT', 'MISSION'].includes(source.boutContext?.role ?? '')
      ? [{ value: 'signal', label: ui('posts.boutRoleSignal') }]
      : []),
    { value: 'quote', label: ui('posts.connectionsQuotes') },
  ];

  return (
    <section
      aria-label={ui('posts.connectedPosts')}
      className="@container mx-auto w-full min-w-0 space-y-6"
    >
      <PageSeo
        title={ui('posts.connectedPosts')}
        description={ui('posts.connectionsDescription')}
        locale={scope.language}
        robots="noindex,follow"
      />
      <header className="-mx-4 border-b border-border-subtle px-4 pb-6 t:-mx-6 t:px-6">
        <div className="mx-auto w-full max-w-3xl min-w-0">
          {!shell.available && (
            <PostBackToolbar
              fallbackTo={sourcePath}
              fallbackLabel={ui('posts.connectionSourcePost')}
              scrollReveal={false}
              className="hidden d:block"
            />
          )}
          {/* Match the detail card's inner gutters, including its mobile edge bleed. */}
          <div className="space-y-4 px-1 t:px-5">
            <h1 className="flex items-center gap-3 text-xl font-semibold">
              {ui('posts.connectedPosts')}
              {matchesViewer && (
                <span className="text-base font-normal text-muted-foreground tabular-nums">
                  {count.toLocaleString(scope.language)}
                </span>
              )}
            </h1>
            {matchesViewer && (
              <PostQuotePreview
                showRoleIcon
                quote={{
                  id: source.id,
                  kind: source.boutContext?.role ?? 'POST',
                  authorPresentation: getPostAuthorPresentation(source),
                  title: preview.title,
                  previewText: preview.description,
                  lang: source.lang,
                  publishedAt: source.publishedAt,
                  author: source.author
                    ? {
                        displayName: source.author.displayName,
                        handle: source.author.handle ?? '',
                      }
                    : null,
                  thumbnail: getPostArticleThumbnail(
                    source,
                    sourcePage.resources.filesById,
                  ),
                }}
              />
            )}
          </div>
        </div>
      </header>
      <HomeFeedToolbar
        layout={layout}
        onLayoutChange={setLayout}
        filterContent={
          <div
            role="group"
            aria-label={ui('posts.connectionsFilterLabel')}
            className="flex min-w-0 flex-wrap items-center gap-2"
          >
            {filters.map((filter) => (
              <Button
                key={filter.value}
                type="button"
                tone="neutral"
                appearance={selectedType === filter.value ? 'solid' : 'outline'}
                aria-pressed={selectedType === filter.value}
                className="h-10 rounded-full px-5 shadow-none"
                onClick={() => setFilter(filter.value)}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        }
      />
      <div className={layout === 'list' ? 'mx-auto w-full max-w-3xl px-5' : undefined}>
        {!matchesViewer || changingFilters ? (
          <PostFeedSkeleton layout={layout} />
        ) : (
          <ConnectionsFeed
            key={JSON.stringify([scope, source.id, type, sort])}
            data={loaderData}
            layout={layout}
            reload={reload}
          />
        )}
      </div>
    </section>
  );
}

function ConnectionsFeed({
  data,
  layout,
  reload,
}: {
  data: ConnectionsData;
  layout: PostFeedLayout;
  reload: () => void;
}) {
  const ui = useUiTranslation();
  const { scope, filters, posts, source, type } = data;
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, filters),
    initialData: { pages: [posts], pageParams: [null] },
    initialDataUpdatedAt: posts.fetchedAt,
    enabled: false,
  });
  const refreshedSource = useRef<number | null>(null);
  const { dataUpdatedAt, refetch } = query;
  useEffect(() => {
    if (refreshedSource.current === posts.fetchedAt) return;
    refreshedSource.current = posts.fetchedAt;
    if (dataUpdatedAt < posts.fetchedAt) void refetch({ cancelRefetch: false });
  }, [posts, dataUpdatedAt, refetch]);
  // Source access can change after SSR; discard the entire page, including its
  // cached source preview, when a subsequent list request loses access.
  if (query.error instanceof PostConnectionsUnavailableError) throw query.error;
  const continuation = getPostContinuation(source);
  const emptyAll = type === 'all';
  return (
    <PostFeedList
      scope={scope}
      filters={filters}
      layout={layout}
      reload={reload}
      allowPin={false}
      label={ui('posts.connectedPosts')}
      emptyMessage={
        <span className="flex flex-col items-center gap-3 text-center">
          <span>
            {ui(emptyAll ? 'posts.connectionsEmpty' : 'posts.connectionsFilteredEmpty')}
          </span>
          {emptyAll && continuation && (
            <>
              {continuation.kind === 'signal' && (
                <span>{ui('posts.connectionsEmptyPrompt')}</span>
              )}
              <Button
                render={<Link to={continuation.path} />}
                nativeButton={false}
                appearance="outline"
                className="mt-2"
              >
                {continuation.kind === 'signal' ? <SignalIcon /> : <ThreadIcon />}
                {ui(
                  continuation.kind === 'signal'
                    ? 'editor.writeContribution'
                    : 'editor.writeQuote',
                )}
              </Button>
            </>
          )}
        </span>
      }
    />
  );
}

export function ErrorBoundary() {
  const ui = useUiTranslation();
  const error = useRouteError();
  const revalidator = useRevalidator();
  const unavailable =
    error instanceof PostConnectionsUnavailableError ||
    (isRouteErrorResponse(error) && (error.status === 403 || error.status === 404));
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <Button
        render={<Link to="/" />}
        nativeButton={false}
        appearance="ghost"
        tone="neutral"
      >
        <ArrowLeft aria-hidden="true" /> {ui('posts.home_13a46')}
      </Button>
      <h1 className="text-xl font-semibold">{ui('posts.connectedPosts')}</h1>
      {unavailable ? (
        <p role="status" className="py-12 text-center text-sm text-muted-foreground">
          {ui('posts.connectionsUnavailable')}
        </p>
      ) : (
        <PostFeedError
          loading={revalidator.state !== 'idle'}
          retry={() => {
            void revalidator.revalidate();
          }}
        />
      )}
    </section>
  );
}
