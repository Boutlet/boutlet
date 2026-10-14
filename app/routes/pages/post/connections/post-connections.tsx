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
import PostFeedList, {
  PostFeedError,
  PostFeedSkeleton,
} from '~/components/domain/post/post-feed-list';
import { PostQuotePreview } from '~/components/domain/post/post-item/components/post-quote-preview';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from '~/components/domain/post/post-item/utils/post-article-preview';
import { SignalIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import {
  Select,
  SelectItem,
  SelectItemText,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { normalizeCount } from '~/lib/numbers/format-count';
import {
  getSignalComposeTarget,
  signalComposePath,
} from '~/lib/posts/compose/signal-compose';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import {
  getPostAuthorPresentation,
  getPostBoutContextPath,
} from '~/lib/posts/post-bout-presentation';
import {
  getPostConnectionsParams,
  PostConnectionsUnavailableError,
} from '~/lib/posts/post-connections';

import type { Route } from './+types/post-connections';

export const handle = pageSeoRouteHandle;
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
  const { scope, source, sourcePage, type, sort } = loaderData;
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
  const selectedSort = pendingParams?.sort ?? sort;
  const reload = useCallback(() => {
    void client.invalidateQueries({ queryKey: ['lists', 'posts', scope] });
    void revalidator.revalidate();
  }, [client, revalidator, scope]);
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);

  const setFilter = (key: 'type' | 'sort', value: string, defaultValue: string) => {
    const params = new URLSearchParams(searchParams);
    if (value === defaultValue) params.delete(key);
    else params.set(key, value);
    setSearchParams(params, { preventScrollReset: true });
  };
  const sourcePath = getPostBoutContextPath(source);
  const preview = getPostArticlePreview(source, scope.language);
  const count = normalizeCount(source.boutContext?.connectedPostCount);
  const filters = [
    { value: 'all', label: ui('posts.connectionsAll') },
    ...(source.boutContext?.role === 'BOUT'
      ? [{ value: 'mission', label: ui('posts.boutRoleMission') }]
      : []),
    { value: 'signal', label: ui('posts.boutRoleSignal') },
    { value: 'quote', label: ui('posts.connectionsQuotes') },
  ];
  const sortItems = [
    { value: 'latest', label: ui('posts.connectionsLatest') },
    { value: 'oldest', label: ui('posts.connectionsOldest') },
  ];

  return (
    <section
      aria-label={ui('posts.connectedPosts')}
      className="@container mx-auto w-full max-w-3xl min-w-0 space-y-6"
    >
      <PageSeo
        title={ui('posts.connectedPosts')}
        description={ui('posts.connectionsDescription')}
        locale={scope.language}
        robots="noindex,follow"
      />
      <Button
        render={<Link to={sourcePath} />}
        nativeButton={false}
        appearance="ghost"
        tone="neutral"
        size="sm"
        className="-ml-2 text-muted-foreground"
      >
        <ArrowLeft aria-hidden="true" /> {ui('posts.connectionSourcePost')}
      </Button>
      <div className="space-y-4">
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
              thumbnail: getPostArticleThumbnail(source, sourcePage.resources.filesById),
            }}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={ui('posts.connectionsFilterLabel')}
          className="flex flex-wrap gap-2"
        >
          {filters.map((filter) => (
            <Button
              key={filter.value}
              type="button"
              tone="neutral"
              size="sm"
              appearance={selectedType === filter.value ? 'solid' : 'outline'}
              aria-pressed={selectedType === filter.value}
              className="rounded-full px-4 shadow-none"
              onClick={() => setFilter('type', filter.value, 'all')}
            >
              {filter.label}
            </Button>
          ))}
        </div>
        <Select
          value={selectedSort}
          items={sortItems}
          onValueChange={(value) => {
            if (value) setFilter('sort', value, 'latest');
          }}
        >
          <SelectTrigger
            aria-label={ui('posts.connectionsSortLabel')}
            size="sm"
            className="w-auto min-w-28"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectPortal>
            <SelectPositioner align="end" sideOffset={6}>
              <SelectPopup>
                <SelectList>
                  {sortItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      <SelectItemText>{item.label}</SelectItemText>
                    </SelectItem>
                  ))}
                </SelectList>
              </SelectPopup>
            </SelectPositioner>
          </SelectPortal>
        </Select>
      </div>
      {!matchesViewer || changingFilters ? (
        <PostFeedSkeleton layout="list" />
      ) : (
        <ConnectionsFeed
          key={JSON.stringify([scope, source.id, type, sort])}
          data={loaderData}
          reload={reload}
        />
      )}
    </section>
  );
}

function ConnectionsFeed({
  data,
  reload,
}: {
  data: ConnectionsData;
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
  const target = getSignalComposeTarget(source);
  const emptyAll = type === 'all';
  return (
    <PostFeedList
      scope={scope}
      filters={filters}
      layout="list"
      reload={reload}
      allowPin={false}
      label={ui('posts.connectedPosts')}
      emptyMessage={
        <span className="flex flex-col items-center gap-3 text-center">
          <span>
            {ui(emptyAll ? 'posts.connectionsEmpty' : 'posts.connectionsFilteredEmpty')}
          </span>
          {emptyAll && target && (
            <>
              <span>{ui('posts.connectionsEmptyPrompt')}</span>
              <Button
                render={<Link to={signalComposePath(target)} />}
                nativeButton={false}
                appearance="outline"
                className="mt-2"
              >
                <SignalIcon /> {ui('editor.writeContribution')}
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
