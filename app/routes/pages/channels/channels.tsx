import { Plus } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { type HeadersFunction, useRevalidator } from 'react-router';

import { channelsLoader } from '~/.server/controllers/channels/channels.controller';
import { PageSeo } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { CURATED_CHANNELS } from '~/lib/channels/curated-channels';

import type { Route } from './+types/channels';
import { ChannelDirectoryCard } from './components/channel-directory-card';

export const loader = (args: Route.LoaderArgs) => channelsLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});

export default function ChannelsPage({ loaderData }: Route.ComponentProps) {
  const { scope, channels, highlights, highlightErrors } = loaderData;
  const root = useRootLoaderData();
  const revalidator = useRevalidator();
  const reload = useCallback(() => {
    void revalidator.revalidate();
  }, [revalidator]);
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);

  return (
    <section aria-label="채널" className="@container mx-auto min-w-0 space-y-8">
      <PageSeo
        title="채널"
        description="관심 있는 주제를 함께 깊이 들여다보세요."
        locale={scope.language}
      />
      <header className="space-y-6 px-1">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">채널</h1>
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
        </div>
        <p className="text-base leading-relaxed text-muted-foreground">
          관심 있는 주제를 함께 깊이 들여다보세요.
        </p>
      </header>
      <div className="grid grid-cols-1 gap-5 @min-[640px]:grid-cols-2 @min-[1040px]:grid-cols-3">
        {matchesViewer
          ? CURATED_CHANNELS.map((config) => (
              <ChannelDirectoryCard
                key={config.slug}
                config={config}
                channel={channels.find((channel) => channel.slug === config.slug) ?? null}
                highlight={highlights[config.slug] ?? null}
                highlightFailed={highlightErrors.includes(config.slug)}
                language={scope.language}
              />
            ))
          : CURATED_CHANNELS.map(({ slug }) => (
              <Skeleton
                key={slug}
                aria-label="채널 불러오는 중"
                className="h-[34rem] w-full rounded-2xl"
              />
            ))}
      </div>
      {matchesViewer && highlightErrors.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground"
        >
          <p>일부 채널의 주요 게시물을 불러오지 못했어요.</p>
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            onClick={reload}
            loading={revalidator.state !== 'idle'}
          >
            다시 시도
          </Button>
        </div>
      )}
    </section>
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
