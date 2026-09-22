import { hashKey, useInfiniteQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { cn } from 'tailwind-variants';

import { VirtualMasonry } from '~/components/data/virtual-masonry';
import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import AiFillIcon from '~/components/svg/ai/ai-fill.svg?react';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { Button } from '~/components/ui/primitives/button';
import { useTabletOrDesktopQuery } from '~/hooks/use-media-query';
import { getTimeAgo } from '~/lib/date';
import { useUiTranslation } from '~/lib/i18n';
import { requestMarketResource } from '~/lib/markets/market-request';
import { safeExternalMarketUrl } from '~/lib/markets/presentation';
import type { MarketRange, MarketStoriesData } from '~/lib/markets/types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import type { News } from '~/lib/warehouse/types/news/news.types';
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
            estimateSize={layout === 'list' ? 180 : 360}
            overscan={items.length}
            cacheKey={hashKey(['markets', 'news', scope, symbol, range, layout])}
            renderItem={(item) => (
              <MarketNewsItem item={item} language={scope.language} layout={layout} />
            )}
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

function MarketNewsItem({
  item,
  language,
  layout,
}: {
  item: News;
  language: string;
  layout: PostFeedLayout;
}) {
  const korean = language.startsWith('ko');
  const title = (korean ? item.titleKo : item.titleEn) || item.title;
  const summary =
    (korean ? item.ref?.summaryKo : item.ref?.summaryEn) ||
    item.ref?.summary ||
    item.preview;
  const href = safeExternalMarketUrl(item.externalPost?.link);
  const publishedAt = Date.parse(item.publishedAt);
  const heading = (
    <h3 className="min-w-0 text-base leading-snug font-semibold">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-sm outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
        >
          {title}
          <ArrowUpRight aria-hidden="true" className="ml-1 inline size-3.5" />
        </a>
      ) : (
        title
      )}
    </h3>
  );
  const thumbnail = item.thumbnail?.smallUrl ? (
    <LazyImage
      src={item.thumbnail.smallUrl}
      alt=""
      className={cn('shrink-0 rounded-lg', layout === 'list' ? 'h-20 w-24' : 'h-16 w-20')}
      imageClassName="object-cover"
    />
  ) : null;
  const summaryBlock = summary ? (
    <div className="flex items-start gap-2 text-sm leading-relaxed">
      <span className="inline-flex h-lh shrink-0 items-center">
        <AiFillIcon aria-hidden="true" className="size-3.5 text-brand" />
      </span>
      <p
        className={cn(
          'min-w-0 flex-1 text-foreground/70',
          layout === 'list' ? 'line-clamp-3' : 'line-clamp-8',
        )}
      >
        {summary}
      </p>
    </div>
  ) : null;
  return (
    <article className="space-y-3 rounded-2xl border border-border-subtle bg-surface-raised p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {korean ? item.provider?.nameKo || item.provider?.name : item.provider?.name}
        </span>
        {Number.isFinite(publishedAt) && (
          <time
            dateTime={item.publishedAt}
            suppressHydrationWarning
            className="shrink-0 whitespace-nowrap"
          >
            {getTimeAgo(item.publishedAt, language)}
          </time>
        )}
      </div>
      {layout === 'list' ? (
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            {heading}
            {summaryBlock}
          </div>
          {thumbnail}
        </div>
      ) : (
        <>
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">{heading}</div>
            {thumbnail}
          </div>
          {summaryBlock}
        </>
      )}
    </article>
  );
}
