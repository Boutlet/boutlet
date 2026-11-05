import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';

import { toHomePostsPage } from '../posts/home-posts.dto';
import { searchPostsList } from '../posts/posts-list.service';
import type { createMixedFeedCache } from './mixed-feed-cache';
import type { MixedCandidate, MixedSourceArgs, MixedSources } from './mixed-feed-core';
import { toMixedNewsListItem } from './mixed-feed-news.dto';
import { accessibleMarketPostWhere } from './posts.service';
import { loadMarketNews, loadMarketNewsById } from './warehouse.service';

const CANDIDATE_PAGE_SIZE = 40;
type CandidateCache = ReturnType<typeof createMixedFeedCache>;
function candidateBounds(args: MixedSourceArgs) {
  // Reuse a minute's public candidates across snapshots, then enforce the exact
  // frozen asOf in the mixer. This upper bound never widens a selected chart range.
  return {
    from: args.range.from,
    to: Math.min(
      Math.ceil(args.asOf / 60_000) * 60_000,
      args.requestedRange?.to ?? Infinity,
    ),
  };
}
export function createMixedSources(cache: CandidateCache, now = Date.now): MixedSources {
  return {
    async posts(args) {
      const range = candidateBounds(args);
      const result = await cache.readCandidates(
        ['posts', args.scope.viewerId, args.symbol.toUpperCase(), range, args.cursor],
        async (signal) => {
          signal.throwIfAborted();
          const where = await accessibleMarketPostWhere(
            args.scope,
            [args.symbol],
            signal,
          );
          const page = await searchPrisma(prisma.post, {
            where: {
              AND: [
                where,
                {
                  publishedAt: {
                    ...(range.from !== null && { gte: new Date(range.from) }),
                    lt: new Date(range.to),
                  },
                },
              ],
            },
            select: { id: true, publishedAt: true },
            orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
            limit: CANDIDATE_PAGE_SIZE,
            cursor: args.cursor,
          });
          signal.throwIfAborted();
          return {
            items: page.items.flatMap((post): MixedCandidate[] =>
              post.publishedAt
                ? [
                    {
                      kind: 'post',
                      id: post.id,
                      publishedAt: post.publishedAt.toISOString(),
                    },
                  ]
                : [],
            ),
            cursor: page.cursor,
          };
        },
        args.signal,
      );
      args.signal.throwIfAborted();
      return result;
    },
    async news(args) {
      const range = candidateBounds(args);
      const language = args.scope.language.startsWith('ja')
        ? 'ja'
        : args.scope.language.startsWith('ko')
          ? 'ko'
          : 'en';
      const result = await cache.readCandidates(
        ['news', language, args.symbol.toUpperCase(), range, args.cursor],
        async (signal) => {
          signal.throwIfAborted();
          const page = await loadMarketNews({
            symbol: args.symbol,
            language,
            range,
            cursor: args.cursor,
            signal,
            limit: CANDIDATE_PAGE_SIZE,
          });
          signal.throwIfAborted();
          return {
            items: page.items
              .filter((item) => item.visibility === true && item.status === 'published')
              .map(
                (item): MixedCandidate => ({
                  kind: 'news',
                  id: item.id,
                  publishedAt: item.publishedAt,
                  news: toMixedNewsListItem(item),
                  verifiedAt: now(),
                }),
              ),
            cursor: page.cursor ?? null,
          };
        },
        args.signal,
      );
      args.signal.throwIfAborted();
      return result;
    },
    async hydrateNews(items, args) {
      args.signal.throwIfAborted();
      const withinRange = (publishedAt: string) => {
        const time = Date.parse(publishedAt);
        return (
          Number.isFinite(time) &&
          (args.range?.from == null || time >= args.range.from) &&
          (args.range?.to == null || time < args.range.to)
        );
      };
      const output: (Extract<MixedCandidate, { kind: 'news' }> | null)[] = new Array(
        items.length,
      );
      let index = 0;
      const lanes = await Promise.allSettled(
        Array.from({ length: Math.min(4, items.length) }, async () => {
          while (index < items.length) {
            const position = index++;
            const item = items[position];
            if (item.verifiedAt > now() - 60_000 && item.verifiedAt <= now()) {
              output[position] = withinRange(item.news.publishedAt) ? item : null;
              continue;
            }
            const checked = await cache.readCandidates(
              ['news-by-id', item.id],
              async (signal) => {
                const article = await loadMarketNewsById(item.id, signal);
                signal.throwIfAborted();
                return {
                  news:
                    article &&
                    article.id === item.id &&
                    article.visibility === true &&
                    article.status === 'published'
                      ? toMixedNewsListItem(article)
                      : null,
                  verifiedAt: now(),
                };
              },
              args.signal,
            );
            output[position] =
              checked.news && withinRange(checked.news.publishedAt)
                ? { ...item, news: checked.news, verifiedAt: checked.verifiedAt }
                : null;
          }
        }),
      );
      args.signal.throwIfAborted();
      const failed = lanes.find((lane) => lane.status === 'rejected');
      if (failed?.status === 'rejected') throw failed.reason;
      return output.filter(
        (item): item is Extract<MixedCandidate, { kind: 'news' }> => item !== null,
      );
    },
    async hydrate(ids, args) {
      args.signal.throwIfAborted();
      if (!ids.length)
        return {
          items: [],
          nextCursor: null,
          fetchedAt: Date.now(),
          resources: {
            filesById: {},
            linkPreviewsById: {},
            codeHtmlsByPostId: {},
            paywallsByPostId: {},
            lockedPaywallsByPostId: {},
          },
        };
      // Only the chosen manifest's IDs reach full documents, paywalls or signing.
      // This reapplies current publication, block and channel membership filters.
      const result = await searchPostsList({
        userId: args.scope.viewerId ?? undefined,
        relatedAssets: [args.symbol],
        additionalWhere: {
          id: { in: ids },
          publishedAt: {
            ...(args.range?.from !== null &&
              args.range?.from !== undefined && { gte: new Date(args.range.from) }),
            ...(args.range?.to !== null &&
              args.range?.to !== undefined && { lt: new Date(args.range.to) }),
          },
        },
        orderBy: 'desc',
        limit: ids.length,
        theme: args.theme ?? 'dark',
        signal: args.signal,
      });
      args.signal.throwIfAborted();
      return toHomePostsPage(result);
    },
  };
}
