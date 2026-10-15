import {
  ChannelStatus,
  ChannelVisibility,
  PostStatus,
  PostType,
  PostVisibility,
  type Prisma,
} from '@prisma/client';

import { CURATED_CHANNELS } from '~/lib/channels/curated-channels';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

import { visibleSidebarAuthorWhere } from '../posts/utils/build-visible-post-author-filter';
import { selectWindowedPostIds } from '../posts/utils/select-windowed-posts';

type RankingReader = Parameters<typeof selectWindowedPostIds>[0]['reader'];
type ExploreAuthorsDependencies = {
  reader: RankingReader;
  findAuthor: (
    where: Prisma.PostWhereInput,
  ) => Promise<{ authorId: string | null } | null>;
  loadLatest: (where: Prisma.PostWhereInput) => Promise<HomePostsPage>;
};

const discoverableChannelWhere: Prisma.ChannelWhereInput = {
  status: ChannelStatus.ACTIVE,
  visibility: { in: [ChannelVisibility.PUBLIC, ChannelVisibility.SYSTEM] },
  deletedAt: null,
  linkOnly: false,
};

/** Public discovery must not expose private/link-only posts even to their members. */
function discoverablePostsWhere(
  viewerId: string | null,
  asOf: Date,
): Prisma.PostWhereInput {
  return {
    type: { in: [PostType.NOTE, PostType.ARTICLE] },
    AND: [visibleSidebarAuthorWhere()],
    status: PostStatus.PUBLISHED,
    visibility: PostVisibility.PUBLIC,
    deletedAt: null,
    publishedAt: { not: null, lte: asOf },
    author: {
      isActive: true,
      deletedAt: null,
      ...(viewerId && {
        id: { not: viewerId },
        blockedBy: { none: { blockerId: viewerId } },
      }),
    },
    OR: [{ channelId: null }, { channel: discoverableChannelWhere }],
  };
}

/**
 * Rank each author's best qualifying post with the shared weekly feed algorithm.
 * Exclude selected authors in the database so prolific authors cannot exhaust a
 * fixed candidate batch. Only the resulting authors' latest posts are hydrated.
 */
export async function selectExploreAuthors(
  {
    scope,
    signal,
    asOf = new Date(),
  }: { scope: HomePostsScope; signal: AbortSignal; asOf?: Date },
  { reader, findAuthor, loadLatest }: ExploreAuthorsDependencies,
): Promise<HomePostsPage> {
  const publicWhere = discoverablePostsWhere(scope.viewerId, asOf);
  const candidateWhere: Prisma.PostWhereInput = {
    AND: [
      publicWhere,
      {
        reactionCount: { gte: 1 },
        channel: {
          ...discoverableChannelWhere,
          slug: { in: CURATED_CHANNELS.map(({ slug }) => slug) },
        },
      },
    ],
  };
  const authorIds: string[] = [];
  const missingPostIds: string[] = [];
  while (authorIds.length < 3) {
    signal.throwIfAborted();
    const where: Prisma.PostWhereInput = {
      AND: [
        candidateWhere,
        { authorId: { notIn: authorIds } },
        { id: { notIn: missingPostIds } },
      ],
    };
    const ranked = await selectWindowedPostIds({
      reader,
      where,
      limit: 1,
      windowDays: 7,
      now: asOf,
      signal,
    });
    const id = ranked.ids[0];
    if (!id) break;
    // Revalidate a candidate changed/deleted between the scalar ranking queries.
    const candidate = await findAuthor({ AND: [where, { id }] });
    signal.throwIfAborted();
    if (!candidate?.authorId) {
      missingPostIds.push(id);
      continue;
    }
    authorIds.push(candidate.authorId);
  }

  const pages = await Promise.all(
    authorIds.map(async (authorId) => {
      signal.throwIfAborted();
      const page = await loadLatest({ AND: [publicWhere, { authorId }] });
      signal.throwIfAborted();
      return page;
    }),
  );
  signal.throwIfAborted();
  const resources: HomePostsPage['resources'] = {
    filesById: {},
    linkPreviewsById: {},
    codeHtmlsByPostId: {},
    paywallsByPostId: {},
    lockedPaywallsByPostId: {},
  };
  for (const page of pages) {
    // Merge only hydrated, access-checked resources; never the candidate documents.
    Object.assign(resources.filesById!, page.resources?.filesById);
    Object.assign(resources.linkPreviewsById!, page.resources?.linkPreviewsById);
    Object.assign(resources.codeHtmlsByPostId!, page.resources?.codeHtmlsByPostId);
    Object.assign(resources.paywallsByPostId!, page.resources?.paywallsByPostId);
    Object.assign(
      resources.lockedPaywallsByPostId!,
      page.resources?.lockedPaywallsByPostId,
    );
  }
  return {
    items: pages.flatMap((page) => page.items.slice(0, 1)),
    nextCursor: null,
    resources,
    fetchedAt: Date.now(),
  };
}
