import type { Prisma, PrismaClient } from '@prisma/client';

import type { PostBoutContext, PostQuote } from '~/common/types/post-bout-context.types';
import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';

import { buildConnectedPostCounts } from './build-connected-post-counts';
import { buildAccessibleConnectedPostWhere } from './build-connected-post-where';
import { buildPostQuotePreview, publicQuoteFileSelect } from './build-post-bout-context';
import { buildQuotePostPolicy } from './build-quote-post-policy';

type SourcePost = {
  id: string;
  originalPostId?: string | null;
  deletedAt?: Date | string | null;
  visibility?: string;
  accessMode?: string;
  document?: unknown;
};
type PostQuoteContext = { quote: PostQuote | null; connectedPostCount: number };

/** Shared, shallow relationships for every Post role. Reads stay bounded per page. */
export async function buildPostQuoteContexts(
  reader: Pick<PrismaClient, 'post' | 'mission' | 'signal'>,
  posts: SourcePost[],
  boutContexts: Map<string, PostBoutContext>,
  {
    userId,
    accessibleChannelIds,
    now = new Date(),
  }: {
    userId?: string;
    accessibleChannelIds?: string[];
    lockedPaywallPostIds?: Set<string>;
    now?: Date;
  } = {},
): Promise<Map<string, PostQuoteContext>> {
  const result = new Map<string, PostQuoteContext>();
  const sources = posts.filter(
    (post) => !post.deletedAt && ['PUBLIC', 'PRIVATE'].includes(post.visibility ?? ''),
  );
  if (!sources.length) return result;
  const policy = buildQuotePostPolicy({ userId, accessibleChannelIds, now });
  const ids = [
    ...new Set(
      sources.flatMap((post) => [
        post.id,
        ...(post.originalPostId ? [post.originalPostId] : []),
      ]),
    ),
  ];
  // The same ACL validates both the source and its quote. Role joins reveal only
  // presentation metadata, so a normal quote never becomes a Signal itself.
  const visiblePosts = await reader.post.findMany({
    where: { AND: [buildAccessibleConnectedPostWhere(policy), { id: { in: ids } }] },
    select: {
      id: true,
      title: true,
      previewText: true,
      i18n: true,
      lastEditedAt: true,
      lastLocalizedAt: true,
      accessMode: true,
      paywalls: {
        where: { scope: 'POST', status: { not: 'DELETED' } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 1,
        select: {
          description: true,
          thumbnailFile: { select: publicQuoteFileSelect },
        },
      },
      lang: true,
      publishedAt: true,
      boutRoot: { select: { publicationOrigin: true } },
      mission: { select: { publicationOrigin: true } },
      signal: { select: { id: true } },
      author: {
        select: {
          displayName: true,
          handle: true,
          currentAvatar: {
            select: {
              status: true,
              isPublic: true,
              deletedAt: true,
              renderCache: true,
              file: { select: publicQuoteFileSelect },
            },
          },
        },
      },
      thumbnailFile: { select: publicQuoteFileSelect },
    } satisfies Prisma.PostSelect,
  });
  const visibleById = new Map(visiblePosts.map((post) => [post.id, post]));
  const ordinaryTargets = sources.filter((post) => {
    const role = boutContexts.get(post.id)?.role;
    return visibleById.has(post.id) && role !== 'BOUT' && role !== 'MISSION';
  });
  const counts = await buildConnectedPostCounts(
    reader,
    ordinaryTargets.map((post) => ({ postId: post.id, boutId: null, missionId: null })),
    policy,
  );
  for (const source of sources) {
    if (!visibleById.has(source.id)) continue;
    const context = boutContexts.get(source.id);
    let quote = context?.quote ?? null;
    if (source.originalPostId && source.originalPostId !== source.id) {
      const original = visibleById.get(source.originalPostId);
      if (original) {
        const kind = original.signal
          ? 'SIGNAL'
          : original.mission
            ? 'MISSION'
            : original.boutRoot
              ? 'BOUT'
              : 'POST';
        quote = buildPostQuotePreview(original, {
          kind,
          publicationOrigin:
            kind === 'MISSION'
              ? original.mission!.publicationOrigin
              : kind === 'BOUT'
                ? original.boutRoot!.publicationOrigin
                : undefined,
        });
      } else {
        // Keep the relationship visible without revealing the inaccessible
        // source's role, text, author, timestamp or media (including old quotes).
        quote = {
          id: source.originalPostId,
          kind: 'POST',
          accessStatus: 'UNAVAILABLE',
          authorPresentation: 'NONE',
          title: null,
          previewText: null,
          lang: '',
          publishedAt: null,
          author: null,
          thumbnail: null,
        };
      }
    }
    result.set(source.id, {
      quote,
      connectedPostCount:
        counts.get(source.id)?.connectedPostCount ?? context?.connectedPostCount ?? 0,
    });
  }
  // Viewer access is not proof that a source belongs in public structured data.
  // Revalidate final targets (including legacy role parents) without identity or
  // membership, using the same current channel, publication and role policy.
  const quoteIds = [
    ...new Set(
      [...result.values()].flatMap(({ quote }) =>
        quote && quote.accessStatus !== 'UNAVAILABLE' ? [quote.id] : [],
      ),
    ),
  ];
  const publicQuotes = quoteIds.length
    ? await reader.post.findMany({
        where: {
          AND: [
            buildAccessibleConnectedPostWhere(buildQuotePostPolicy({ now })),
            { id: { in: quoteIds } },
          ],
        },
        // No document, paid preview or viewer-dependent attribution is needed.
        select: { id: true, type: true } satisfies Prisma.PostSelect,
      })
    : [];
  const publicById = new Map(publicQuotes.map((post) => [post.id, post]));
  for (const context of result.values()) {
    if (!context.quote) continue;
    const quote = { ...context.quote };
    delete quote.seo;
    const publicPost = publicById.get(quote.id);
    if (
      quote.accessStatus !== 'UNAVAILABLE' &&
      publicPost &&
      (publicPost.type === 'ARTICLE' || publicPost.type === 'NOTE')
    ) {
      quote.seo = {
        publicIndexable: true,
        type: publicPost.type,
        canonicalUrl: new URL(
          `/posts/${encodeURIComponent(publicPost.id)}`,
          BOUTLET_SITE_ORIGIN,
        ).href,
      };
    }
    context.quote = quote;
  }
  return result;
}
