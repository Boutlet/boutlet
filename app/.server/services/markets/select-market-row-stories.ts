import type { Prisma } from '@prisma/client';

import type { MarketStorySummary } from '~/lib/markets/types';

import { toMarketStorySummary } from './market-story.dto';

const storySelect = {
  id: true,
  title: true,
  previewText: true,
  accessMode: true,
  lang: true,
  i18n: true,
  relatedAssets: true,
  publishedAt: true,
} as const;

type StoryPost = Prisma.PostGetPayload<{ select: typeof storySelect }>;
type StoryReader = {
  findMany(args: {
    where: Prisma.PostWhereInput;
    orderBy: Prisma.PostOrderByWithRelationInput[];
    take: number;
    select: typeof storySelect;
  }): Promise<StoryPost[]>;
};

export async function selectMarketRowStories({
  reader,
  where,
  symbols,
  signal,
}: {
  reader: StoryReader;
  where: Prisma.PostWhereInput;
  symbols: string[];
  signal: AbortSignal;
}): Promise<Record<string, MarketStorySummary[]>> {
  const remaining = new Set(symbols);
  const stories = new Map<string, MarketStorySummary[]>();

  while (remaining.size > 0) {
    signal.throwIfAborted();
    // A full batch must fill at least one symbol, even for a large directory page.
    const take = Math.max(200, remaining.size * 2);
    const rows = await reader.findMany({
      where: { AND: [where, { relatedAssets: { hasSome: [...remaining] } }] },
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
      take,
      select: storySelect,
    });
    signal.throwIfAborted();

    // A narrower query starts from the newest post again; replace partial results.
    for (const symbol of remaining) stories.delete(symbol);
    for (const post of rows) {
      if (!post.publishedAt) continue;
      for (const symbol of new Set(post.relatedAssets)) {
        if (!remaining.has(symbol)) continue;
        const selected = stories.get(symbol) ?? [];
        if (selected.length === 2) continue;
        selected.push(toMarketStorySummary({ ...post, publishedAt: post.publishedAt }));
        stories.set(symbol, selected);
      }
    }
    if (rows.length < take) break;
    // Busy symbols cannot hide older stories belonging to less active symbols.
    for (const symbol of remaining) {
      if (stories.get(symbol)?.length === 2) remaining.delete(symbol);
    }
  }
  return Object.fromEntries(stories);
}
