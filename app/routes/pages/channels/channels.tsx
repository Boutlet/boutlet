import {
  Bot,
  ChartNoAxesCombined,
  Code2,
  Globe2,
  Network,
  Plus,
  Radio,
  Rocket,
  Users,
} from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { type HeadersFunction, Link, useNavigation, useRevalidator } from 'react-router';
import { cn } from 'tailwind-variants';

import { channelsLoader } from '~/.server/controllers/channels/channels.controller';
import type { ChannelData } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { PostCommentsOverlayProvider } from '~/components/domain/post/comments/post-comments-overlay';
import { PostReactionMenuProvider } from '~/components/domain/post/post-item';
import { ChannelIcon } from '~/components/icons';
import { PageSeo } from '~/components/page-seo';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  CURATED_CHANNELS,
  type CuratedChannelSlug,
} from '~/lib/channels/curated-channels';

import type { Route } from './+types/channels';
import { ChannelFollowButton } from './components/channel-follow-button';
import { ChannelPostCollection } from './components/channel-post-collection';

export const loader = (args: Route.LoaderArgs) => channelsLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders }) => loaderHeaders;

const categoryIcons = {
  'why-trending': Radio,
  'crypto-research': ChartNoAxesCombined,
  'ai-frontier': Bot,
  'indie-launch': Rocket,
  'dev-hub': Code2,
  'onchain-lounge': Network,
} satisfies Record<CuratedChannelSlug, typeof Radio>;

function CategoryIcon({
  slug,
  className,
}: {
  slug: CuratedChannelSlug;
  className?: string;
}) {
  const Icon = categoryIcons[slug];
  return (
    <Icon
      aria-hidden="true"
      strokeWidth={1.75}
      className={cn('size-5 shrink-0', className)}
    />
  );
}

function ChannelAvatar({
  channel,
  slug,
}: {
  channel: ChannelData;
  slug: CuratedChannelSlug;
}) {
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
      <CategoryIcon slug={slug} className="size-6" />
    </span>
  );
}

export default function ChannelsPage({ loaderData }: Route.ComponentProps) {
  const { scope, channels, selectedSlug, popular, hasPostsError } = loaderData;
  const root = useRootLoaderData();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const reload = useCallback(() => {
    void revalidator.revalidate();
  }, [revalidator]);
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const selected = channels.find((channel) => channel.slug === selectedSlug);
  const category = CURATED_CHANNELS.find((channel) => channel.slug === selectedSlug)!;
  const changingChannel =
    navigation.state !== 'idle' && navigation.location?.pathname === '/channels';
  return (
    <section aria-label="채널" className="@container mx-auto min-w-0 space-y-8">
      <PageSeo
        title="채널"
        description="실시간 이슈부터 트레이딩, AI, 프로젝트, 개발, Web3까지. 관심 있는 채널의 이야기를 만나보세요."
        locale={scope.language}
      />
      <header className="flex items-start justify-between gap-4 px-1">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">채널</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            관심 있는 주제를 함께 깊이 들여다보세요.
          </p>
        </div>
        <Button
          appearance="outline"
          tone="neutral"
          disabled
          title="채널 추가 기능을 준비하고 있어요."
          className="shrink-0"
        >
          <Plus aria-hidden="true" strokeWidth={1.75} />
          채널 추가
        </Button>
      </header>

      <nav
        aria-label="채널 선택"
        className="grid grid-cols-1 gap-3 @min-[320px]:grid-cols-2 @min-[720px]:grid-cols-3 @min-[1100px]:grid-cols-6"
      >
        {CURATED_CHANNELS.map(({ slug, category }) => {
          const channel = channels.find((item) => item.slug === slug);
          const active = slug === selectedSlug;
          return (
            <Link
              key={slug}
              to={`/channels?channel=${slug}`}
              preventScrollReset
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-w-0 items-center gap-3 rounded-2xl border p-4 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                active
                  ? 'border-brand-border bg-brand-soft'
                  : 'border-border-subtle bg-surface-raised hover:border-border hover:bg-neutral-soft',
              )}
            >
              <span
                className={cn(
                  'flex size-10 shrink-0 items-center justify-center rounded-xl',
                  active
                    ? 'bg-background/60 text-brand-text'
                    : 'bg-neutral-soft text-muted-foreground',
                )}
              >
                <CategoryIcon slug={slug} />
              </span>
              <span className="min-w-0 space-y-1">
                <span className="block truncate text-sm font-semibold">{category}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {channel?.name ?? '채널 준비 중'}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>

      {!matchesViewer ? (
        <div role="status" aria-label="채널 불러오는 중" className="space-y-5">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !selected ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-subtle px-6 py-20 text-center">
          <ChannelIcon className="size-9 text-muted-foreground" />
          <h2 className="text-base font-semibold">
            {category.category} 채널을 준비하고 있어요.
          </h2>
          <p className="text-sm text-muted-foreground">
            다른 채널의 이야기를 먼저 둘러보세요.
          </p>
        </div>
      ) : (
        <div
          key={JSON.stringify([scope, selectedSlug])}
          aria-busy={changingChannel || revalidator.state !== 'idle'}
          className="min-w-0 space-y-8"
        >
          <section
            aria-label={`${selected.name} 채널 정보`}
            className="space-y-5 border-b border-border-subtle pb-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <ChannelAvatar channel={selected} slug={selectedSlug} />
                <div className="min-w-0 space-y-1">
                  <h2 className="text-xl font-semibold tracking-tight wrap-anywhere">
                    {selected.name}
                  </h2>
                  <p className="text-xs text-muted-foreground">/{selected.slug}</p>
                </div>
              </div>
              <ChannelFollowButton channel={selected} onJoined={reload} />
            </div>
            {(selected.shortDescription || selected.description) && (
              <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                {selected.shortDescription || selected.description}
              </p>
            )}
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <Globe2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
                공개 채널
              </li>
              <li className="flex items-center gap-1.5">
                <Users aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {selected.joinPolicy === 'OPEN'
                  ? '누구나 가입'
                  : selected.joinPolicy === 'APPROVAL_REQUIRED'
                    ? '승인 후 가입'
                    : '초대로 가입'}
              </li>
            </ul>
          </section>
          <PostCommentsOverlayProvider scope={scope} viewer={root?.user ?? null}>
            <PostReactionMenuProvider>
              <section
                aria-labelledby="channel-popular-title"
                className="min-w-0 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="channel-popular-title" className="text-base font-semibold">
                    지금, 이 채널에서
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    최근 7일 · 반응과 댓글이 많은 이야기
                  </p>
                </div>
                {hasPostsError ? (
                  <SectionError reload={reload} loading={revalidator.state !== 'idle'} />
                ) : (
                  <ChannelPostCollection
                    page={popular}
                    scope={scope}
                    channelSlug={selectedSlug}
                  />
                )}
              </section>
            </PostReactionMenuProvider>
          </PostCommentsOverlayProvider>
        </div>
      )}
    </section>
  );
}

function SectionError({ reload, loading }: { reload: () => void; loading: boolean }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-2xl border border-border-subtle py-12 text-sm text-muted-foreground"
    >
      <p>이야기를 불러오지 못했어요.</p>
      <Button
        appearance="outline"
        tone="neutral"
        size="sm"
        onClick={reload}
        loading={loading}
      >
        다시 시도
      </Button>
    </div>
  );
}

export function ErrorBoundary() {
  const revalidator = useRevalidator();
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">채널</h1>
      <div role="alert" className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="text-sm text-muted-foreground">
          채널을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.
        </p>
        <Button
          appearance="outline"
          tone="neutral"
          onClick={() => void revalidator.revalidate()}
          loading={revalidator.state !== 'idle'}
        >
          다시 시도
        </Button>
      </div>
    </section>
  );
}
