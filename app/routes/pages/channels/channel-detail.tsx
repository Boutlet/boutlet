import { useQueryClient } from '@tanstack/react-query';
import { Globe2, Users } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import { channelDetailLoader } from '~/.server/controllers/channels/channels.controller';
import type { ChannelData } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { StreamedInfiniteListBoundary } from '~/components/data/streamed-infinite-list-boundary';
import PostFeedList, {
  PostFeedError,
  PostFeedInitialError,
  PostFeedSkeleton,
} from '~/components/domain/post/post-feed-list';
import { PageSeo } from '~/components/page-seo';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { ChannelFeedSort } from '~/lib/channels/channel-feed';
import { getChannelCategoryLabels } from '~/lib/channels/channel-presentation';
import { CURATED_CHANNELS } from '~/lib/channels/curated-channels';
import { formatCount } from '~/lib/numbers/format-count';
import { postListKey } from '~/lib/posts/post-list';
import { HomeFeedToolbar } from '~/routes/pages/home/components/home-feed-toolbar';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import type { Route } from './+types/channel-detail';
import { ChannelCategoryIcon } from './components/channel-category-icon';
import { ChannelFollowButton } from './components/channel-follow-button';

export const loader = (args: Route.LoaderArgs) => channelDetailLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});

function ChannelAvatar({ channel }: { channel: ChannelData }) {
  const cache = channel.currentAvatar?.renderCache as AvatarRenderCache | null;
  const url = cache?.derivatives?.md?.url || cache?.original?.url;
  return url ? (
    <Avatar
      size="xl"
      src={url}
      alt=""
      aria-hidden="true"
      fallback={
        cache?.original?.blurhash ? (
          <AvatarBlurhash hash={cache.original.blurhash} />
        ) : (
          channel.name.slice(0, 1)
        )
      }
    />
  ) : (
    <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
      <ChannelCategoryIcon slug={channel.slug} className="size-6" />
    </span>
  );
}

export default function ChannelDetailPage({ loaderData }: Route.ComponentProps) {
  const { scope, channel, sort, filters, posts } = loaderData;
  const root = useRootLoaderData();
  const client = useQueryClient();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const [searchParams, setSearchParams] = useSearchParams();
  const layout = usePostFeedView((state) => state.layout);
  const setLayout = usePostFeedView((state) => state.setLayout);
  const category = CURATED_CHANNELS.find((item) => item.slug === channel.slug)?.category;
  const categories = getChannelCategoryLabels(channel.categories, category);
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  const reload = useCallback(() => {
    void client.invalidateQueries({
      queryKey: ['lists', 'posts', scope, { channelSlug: channel.slug }],
    });
    void revalidator.revalidate();
  }, [client, revalidator, scope, channel.slug]);
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const changeSort = (next: ChannelFeedSort) => {
    if (next === sort) return;
    const params = new URLSearchParams(searchParams);
    if (next === 'recommended') params.delete('sort');
    else params.set('sort', next);
    setSearchParams(params, { preventScrollReset: true });
  };
  const fallback = <PostFeedSkeleton layout={layout} />;
  const changingSort =
    navigation.state !== 'idle' &&
    navigation.location?.pathname === `/channels/${channel.slug}`;

  return (
    <section
      aria-label={`${channel.name} 채널`}
      className="mx-auto w-full min-w-0 space-y-6"
    >
      <PageSeo
        title={channel.name}
        description={
          channel.shortDescription ||
          channel.description ||
          `${channel.name}의 이야기를 만나보세요.`
        }
        locale={scope.language}
      />
      <header className="space-y-5 border-b border-border-subtle px-3 pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <ChannelAvatar channel={channel} />
            <div className="min-w-0 space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
                {channel.name}
              </h1>
              {categories.length > 0 && (
                <p className="text-sm text-muted-foreground">{categories.join(' · ')}</p>
              )}
            </div>
          </div>
          {matchesViewer && (
            <ChannelFollowButton
              key={`${scope.viewerId}:${channel.id}`}
              channel={channel}
              onJoined={reload}
            />
          )}
        </div>
        {(channel.shortDescription || channel.description) && (
          <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
            {channel.shortDescription || channel.description}
          </p>
        )}
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <Globe2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
            공개 채널
          </li>
          <li className="flex items-center gap-1.5">
            <Users aria-hidden="true" className="size-4" strokeWidth={1.75} />
            멤버 {formatCount(channel.memberCount, scope.language)}명
          </li>
        </ul>
      </header>
      <HomeFeedToolbar
        key={channel.id}
        layout={layout}
        onLayoutChange={setLayout}
        sort={sort}
        onSortChange={changeSort}
      />
      <div aria-busy={changingSort || undefined}>
        {matchesViewer ? (
          <StreamedInfiniteListBoundary
            key={JSON.stringify([scope, channel.id, sort])}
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
              layout={layout}
              reload={reload}
              label={`${channel.name}의 포스트 목록`}
              emptyMessage="아직 이 채널에 게시된 이야기가 없어요."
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
  const revalidator = useRevalidator();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section className="mx-auto space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {missing ? '채널을 찾을 수 없어요.' : '채널을 불러오지 못했어요.'}
      </h1>
      <p className="text-sm text-muted-foreground">
        {missing
          ? '주소를 확인하거나 다른 채널을 둘러보세요.'
          : '잠시 후 다시 시도해 주세요.'}
      </p>
      {!missing && (
        <Button
          appearance="outline"
          tone="neutral"
          onClick={() => void revalidator.revalidate()}
          loading={revalidator.state !== 'idle'}
        >
          다시 시도
        </Button>
      )}
      <Link to="/channels" className="block text-sm font-medium text-brand-text">
        채널 둘러보기
      </Link>
    </section>
  );
}
