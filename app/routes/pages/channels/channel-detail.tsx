import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { Blurhash } from 'react-blurhash';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useLocation,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import { channelDetailLoader } from '~/.server/controllers/channels/channels.controller';
import type { ChannelData } from '~/common/types/data.types';
import type {
  AvatarRenderCache,
  FileRenderCache,
} from '~/common/types/render-cache.types';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import { ComposePostButton } from '~/components/domain/post/compose-post-button';
import PostFeedList, {
  PostFeedError,
  PostFeedInitialError,
  PostFeedSkeleton,
} from '~/components/domain/post/post-feed-list';
import { GlobeIcon, PostIcon, UsersIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  type ChannelFeedSort,
  getChannelFeedSelection,
  updateChannelFeedParams,
} from '~/lib/channels/channel-feed';
import { isChannelWritable } from '~/lib/channels/channel-posting-policy';
import {
  getChannelCategoryLabels,
  getLocalizedChannelDescription,
  getLocalizedChannelName,
} from '~/lib/channels/channel-presentation';
import { CURATED_CHANNELS } from '~/lib/channels/curated-channels';
import { useUiTranslation } from '~/lib/i18n';
import { createUiTranslator, uiLanguage } from '~/lib/i18n/translate';
import { formatCount } from '~/lib/numbers/format-count';
import type { DiscoveryFeedSelection } from '~/lib/posts/discovery-posts';
import { postListKey } from '~/lib/posts/post-list';
import { buildPageJsonLd, jsonLdMeta } from '~/lib/seo/json-ld';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';
import { HomeFeedToolbar } from '~/routes/pages/home/components/home-feed-toolbar';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import type { Route } from './+types/channel-detail';
import { ChannelCategoryIcon } from './components/channel-category-icon';
import { ChannelFollowButton } from './components/channel-follow-button';
import { ChannelSidePanel } from './components/channel-side-panel';

export const handle = { ...pageSeoRouteHandle, sidePanel: 'page' } as const;

export const meta: Route.MetaFunction = ({ loaderData, error, location }) => {
  if (error || !loaderData) return [];
  const { channel, scope } = loaderData;
  const ui = createUiTranslator(scope.language);
  const name = getLocalizedChannelName(channel, scope.language);
  const description = getLocalizedChannelDescription(channel, scope.language);
  return jsonLdMeta(
    buildPageJsonLd({
      url: getSitePageSeoUrl(
        `/channels/${encodeURIComponent(channel.slug)}`,
        location.pathname,
      ),
      name,
      description:
        description || ui('channels.exploreStoriesFromValue_2a555', { p0: name }),
      language: uiLanguage(scope.language),
      type: 'CollectionPage',
    }),
  );
};

export const loader = (args: Route.LoaderArgs) => channelDetailLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});

function getChannelCoverSource(channel: ChannelData) {
  const cache = channel.coverFile?.renderCache as FileRenderCache | null;
  return [
    cache?.imageVariants?.large,
    cache?.preview,
    cache?.imageVariants?.medium,
    cache?.original,
    cache?.thumbnails?.lg,
  ].find((candidate) => candidate?.url);
}

function ChannelBanner({ channel }: { channel: ChannelData }) {
  const cache = channel.coverFile?.renderCache as FileRenderCache | null;
  const source = getChannelCoverSource(channel);
  const fallback = (
    <div className="h-full w-full bg-linear-to-br from-brand-soft via-brand-soft to-neutral-soft" />
  );

  return (
    <div
      aria-hidden="true"
      className="relative aspect-4/1 max-h-60 min-h-32 w-full overflow-hidden rounded-2xl bg-brand-soft"
    >
      {source?.url ? (
        <LazyImage
          src={source.url}
          alt=""
          lazy={false}
          className="absolute inset-0 h-full w-full"
          imageClassName="object-cover"
          placeholder={
            cache?.original?.blurhash ? (
              <Blurhash hash={cache.original.blurhash} width="100%" height="100%" />
            ) : (
              fallback
            )
          }
          errorFallback={fallback}
        />
      ) : (
        fallback
      )}
    </div>
  );
}

function ChannelAvatar({ channel, name }: { channel: ChannelData; name: string }) {
  const cache = channel.currentAvatar?.renderCache as AvatarRenderCache | null;
  const url =
    cache?.derivatives?.lg?.url || cache?.derivatives?.md?.url || cache?.original?.url;
  return url ? (
    <Avatar
      size="2xl"
      className="size-20 rounded-2xl sm:size-24"
      src={url}
      alt=""
      aria-hidden="true"
      fallback={
        cache?.original?.blurhash ? (
          <AvatarBlurhash hash={cache.original.blurhash} />
        ) : (
          name.slice(0, 1)
        )
      }
    />
  ) : (
    <span className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-text sm:size-24">
      <ChannelCategoryIcon slug={channel.slug} className="size-8" />
    </span>
  );
}

export default function ChannelDetailPage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const { scope, channel, selection, filters, posts } = loaderData;
  const root = useRootLoaderData();
  const client = useQueryClient();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const changingFilters =
    navigation.state !== 'idle' && navigation.location?.pathname === location.pathname;
  const activeSearchParams = changingFilters
    ? new URLSearchParams(navigation.location.search)
    : searchParams;
  const activeSelection = getChannelFeedSelection(activeSearchParams);
  const layout = usePostFeedView((state) => state.layout);
  const setLayout = usePostFeedView((state) => state.setLayout);
  const category = CURATED_CHANNELS.find((item) => item.slug === channel.slug)?.category;
  const channelName = getLocalizedChannelName(channel, scope.language);
  const channelDescription = getLocalizedChannelDescription(channel, scope.language);
  const categories = getChannelCategoryLabels(
    channel.categories,
    category ? ui(category) : undefined,
    scope.language,
  );
  const coverImage = getChannelCoverSource(channel);
  const channelPageUrl = getSitePageSeoUrl(
    `/channels/${encodeURIComponent(channel.slug)}`,
    location.pathname,
  );
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  const canWrite =
    matchesViewer &&
    !!root?.user &&
    channel.status === 'ACTIVE' &&
    isChannelWritable(channel.postingPolicy, channel.members?.[0]);
  const reload = useCallback(() => {
    void client.invalidateQueries({
      queryKey: [
        'lists',
        'posts',
        scope,
        { discovery: { surface: 'channel', channelSlug: channel.slug } },
      ],
    });
    void revalidator.revalidate();
  }, [client, revalidator, scope, channel.slug]);
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const changeSelection = (patch: Partial<DiscoveryFeedSelection>) => {
    setSearchParams(updateChannelFeedParams(activeSearchParams, patch), {
      preventScrollReset: true,
    });
  };
  const changeSort = (sort: ChannelFeedSort) => changeSelection({ sort });
  const fallback = <PostFeedSkeleton layout={layout} />;

  return (
    <section
      aria-label={ui('channels.valueChannel_71eb3', { p0: channelName })}
      className="mx-auto w-full min-w-0 space-y-6"
    >
      {matchesViewer && <ChannelSidePanel channelId={channel.id} />}
      <PageSeo
        title={channelName}
        description={
          channelDescription ||
          ui('channels.exploreStoriesFromValue_2a555', { p0: channelName })
        }
        locale={scope.language}
        canonicalUrl={channelPageUrl}
        imageUrl={coverImage?.url ?? undefined}
        imageAlt={
          coverImage?.url
            ? ui('channels.channelBannerAlt', { name: channelName })
            : 'Boutlet'
        }
        imageWidth={coverImage?.width ?? undefined}
        imageHeight={coverImage?.height ?? undefined}
      />
      <header className="-mx-4 border-b border-border-subtle px-4 pb-6 t:-mx-6 t:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <ChannelBanner channel={channel} />
          <div className="space-y-5 px-3 sm:px-5">
            <div className="flex items-start justify-between gap-4">
              <div className="relative -mt-6 shrink-0 rounded-2xl bg-surface ring-4 ring-surface sm:-mt-8">
                <ChannelAvatar channel={channel} name={channelName} />
              </div>
              {matchesViewer && (
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 pt-3">
                  {canWrite && <ComposePostButton channelSlug={channel.slug} />}
                  <ChannelFollowButton
                    key={`${scope.viewerId}:${channel.id}`}
                    channel={channel}
                    onMembershipChange={reload}
                  />
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
                {channelName}
              </h1>
              {categories.length > 0 && (
                <p className="text-sm text-muted-foreground">{categories.join(' · ')}</p>
              )}
            </div>
            {channelDescription && (
              <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                {channelDescription}
              </p>
            )}
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <GlobeIcon className="size-4" />
                {ui('channels.publicChannel_a091e')}
              </li>
              <li className="flex items-center gap-1.5">
                <UsersIcon className="size-4" />
                {ui('channels.memberCount', {
                  count: formatCount(channel.memberCount, scope.language),
                })}
              </li>
              <li
                className="flex items-center gap-1.5"
                title={ui('channels.inTheLast7Days_4ed9d')}
              >
                <PostIcon className="size-4" />
                {ui('channels.newPostCount', {
                  count: formatCount(channel.recentPostCount, scope.language),
                })}
              </li>
            </ul>
          </div>
        </div>
      </header>
      <HomeFeedToolbar
        key={channel.id}
        layout={layout}
        onLayoutChange={setLayout}
        sort={activeSelection.sort}
        onSortChange={changeSort}
        selection={activeSelection}
        filterMode="post-type"
        onSelectionChange={changeSelection}
      />
      <div aria-busy={changingFilters || undefined}>
        {matchesViewer ? (
          <StreamedInfiniteListBoundary
            key={JSON.stringify([scope, channel.id, selection])}
            queryKey={postListKey(scope, filters)}
            page={posts}
            fallback={fallback}
            staleElement={
              <PostFeedError retry={reload} loading={revalidator.state !== 'idle'} />
            }
            errorElement={
              <PostFeedInitialError scope={scope} filters={filters} reload={reload} />
            }
          >
            <PostFeedList
              scope={scope}
              filters={filters}
              initialPage={posts}
              layout={layout}
              reload={reload}
              label={ui('channels.postsInValue_a3e8c', { p0: channelName })}
              emptyMessage={ui('channels.noStoriesInThisChannelYet_b1a49')}
            />
          </StreamedInfiniteListBoundary>
        ) : (
          fallback
        )}
      </div>
    </section>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const ui = useUiTranslation();
  const revalidator = useRevalidator();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section className="mx-auto space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {missing
          ? ui('channels.weCouldnTFindThisChannel_927c6')
          : ui('channels.weCouldnTLoadChannels_e969f')}
      </h1>
      <p className="text-sm text-muted-foreground">
        {missing
          ? ui('channels.checkTheAddressOrExploreAnotherChannel_494f5')
          : ui('channels.pleaseTryAgainShortly_92020')}
      </p>
      {!missing && (
        <Button
          appearance="outline"
          tone="neutral"
          onClick={() => void revalidator.revalidate()}
          loading={revalidator.state !== 'idle'}
        >
          {ui('channels.tryAgain_0c767')}
        </Button>
      )}
      <Link to="/channels" className="block text-sm font-medium text-brand-text">
        {ui('channels.exploreChannels_36f37')}
      </Link>
    </section>
  );
}
