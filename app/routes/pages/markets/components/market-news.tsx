import { hashKey, useInfiniteQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { cn } from 'tailwind-variants';

import { VirtualMasonry } from '~/components/data/virtual-masonry';
import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { Button } from '~/components/ui/primitives/button';
import { useTabletOrDesktopQuery } from '~/hooks/use-media-query';
import { useUiTranslation } from '~/lib/i18n';
import { requestMarketResource } from '~/lib/markets/market-request';
import { safeExternalMarketUrl } from '~/lib/markets/presentation';
import type { MarketRange, MarketStoriesData } from '~/lib/markets/types';
import { useMarketTimeZone } from '~/lib/markets/use-market-time-zone';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { MarketError } from './market-controls';

export function MarketNews({
  scope,
  symbol,
  range,
  layout,
  initial,
}: {
  scope: HomePostsScope;
  symbol: string;
  range: MarketRange;
  layout: PostFeedLayout;
  initial: MarketStoriesData['news'];
}) {
  const ui = useUiTranslation();
  const timeZone = useMarketTimeZone();
  const itemGap = useTabletOrDesktopQuery() ? 16 : 24;
  const scrollElement = useRootScrollStore((state) => state.rootEl);
  const query = useInfiniteQuery({
    queryKey: ['markets', 'news', scope, symbol, range],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({ tab: 'news' });
      if (range.from !== null && range.to !== null) {
        params.set('from', String(range.from));
        params.set('to', String(range.to));
      }
      if (pageParam) params.set('newsCursor', pageParam);
      const data = await requestMarketResource<MarketStoriesData>(
        `/resources/markets/${encodeURIComponent(symbol)}/stories`,
        params,
        signal,
        scope,
      );
      if (data.errors.news || !data.news) throw new Error('Market news unavailable');
      return data.news;
    },
    initialData: initial ? { pages: [initial], pageParams: [null] } : undefined,
    getNextPageParam: (last, _pages, _param, params) =>
      last.cursor && !params.includes(last.cursor) ? last.cursor : undefined,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const items = [
    ...new Map(
      query.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item]) ??
        [],
    ).values(),
  ];
  if (!query.data)
    return query.isError ? (
      <MarketError retry={() => void query.refetch()} />
    ) : (
      <p role="status" className="py-10 text-sm text-muted-foreground">
        {ui('markets.loadingNews')}
      </p>
    );
  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <p className="rounded-2xl border border-border-subtle px-5 py-14 text-center text-sm text-muted-foreground">
          {ui('markets.noNews')}
        </p>
      ) : (
        <div
          className={cn(
            '-mx-4 flex w-[calc(100%+2rem)] flex-col gap-4 t:mx-auto t:w-full',
            layout === 'list' && 't:max-w-3xl',
          )}
        >
          <VirtualMasonry
            items={items}
            getItemKey={(item) => item.id}
            scrollElement={scrollElement}
            columns={layout === 'list' ? 1 : undefined}
            minColumnWidth={300}
            maxColumns={3}
            gap={itemGap}
            estimateSize={180}
            cacheKey={hashKey(['markets', 'news', scope, symbol, range, layout])}
            renderItem={(item) => {
              const korean = scope.language.startsWith('ko');
              const title = (korean ? item.titleKo : item.titleEn) || item.title;
              const summary =
                (korean ? item.ref?.summaryKo : item.ref?.summaryEn) ||
                item.ref?.summary ||
                item.preview;
              const href = safeExternalMarketUrl(item.externalPost?.link);
              const time = new Date(item.publishedAt);
              return (
                <article className="space-y-3 rounded-2xl border border-border-subtle bg-surface-raised p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {korean
                        ? item.provider?.nameKo || item.provider?.name
                        : item.provider?.name}
                    </span>
                    {Number.isFinite(time.getTime()) && (
                      <time dateTime={time.toISOString()}>
                        {new Intl.DateTimeFormat(scope.language, {
                          timeZone,
                          hourCycle: 'h23',
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        }).format(time)}{' '}
                        {timeZone}
                      </time>
                    )}
                  </div>
                  <div className="flex items-start gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <h3 className="text-base leading-snug font-semibold">
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-sm outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {title}
                            <ArrowUpRight
                              aria-hidden="true"
                              className="ml-1 inline size-3.5"
                            />
                          </a>
                        ) : (
                          title
                        )}
                      </h3>
                      {summary && (
                        <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                          {summary}
                        </p>
                      )}
                    </div>
                    {item.thumbnail?.smallUrl && (
                      <LazyImage
                        src={item.thumbnail.smallUrl}
                        alt=""
                        className="h-16 w-20 shrink-0 rounded-lg"
                        imageClassName="object-cover"
                      />
                    )}
                  </div>
                </article>
              );
            }}
          />
        </div>
      )}
      {query.isError && <MarketError retry={() => void query.refetch()} />}
      {query.hasNextPage && (
        <div className="flex justify-center">
          <Button
            appearance="outline"
            size="sm"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage({ cancelRefetch: false })}
          >
            {ui('markets.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}
