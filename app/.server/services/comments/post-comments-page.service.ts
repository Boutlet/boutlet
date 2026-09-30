import { ChannelMemberStatus, ChannelStatus, PostStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';
import { serializeListValue } from '~/.server/services/posts/home-posts.dto';
import { buildBlockedAuthorFilter } from '~/.server/services/posts/utils/build-blocked-author-filter';
import { buildChannelPostAccessFilter } from '~/.server/services/posts/utils/build-channel-post-access-filter';
import { parseCommentsPage } from '~/lib/posts/comments';

/** Keep the initial document's visibility equal to Fastify comment reads. */
export async function requirePublishedCommentPost(postId: string, userId?: string) {
  const memberships = userId
    ? await prisma.channelMember.findMany({
        where: {
          userId,
          status: ChannelMemberStatus.ACTIVE,
          channel: { posts: { some: { id: postId } } },
        },
        select: { channelId: true },
      })
    : [];
  const post = await prisma.post.findFirst({
    where: {
      id: postId,
      status: PostStatus.PUBLISHED,
      deletedAt: null,
      publishedAt: { not: null },
      AND: [
        buildBlockedAuthorFilter(userId),
        buildChannelPostAccessFilter({
          userId,
          accessibleChannelIds: memberships.map((row) => row.channelId),
        }),
        {
          OR: [
            { channelId: null },
            {
              channel: { status: { in: [ChannelStatus.ACTIVE, ChannelStatus.DELETED] } },
            },
          ],
        },
      ],
    },
    select: { id: true },
  });
  if (!post) throw new Response('포스트를 찾을 수 없습니다.', { status: 404 });
}

const authorSelect = {
  id: true,
  kind: true,
  displayName: true,
  handle: true,
  currentAvatar: { select: { fileId: true, renderCache: true } },
} as const;
const relations = {
  author: { select: authorSelect },
  reactions: { select: { userId: true, kind: true } },
} as const;

/** Initial loader only. Later pages and every mutation use the Fastify REST API. */
export async function loadPostCommentsPage(
  postId: string,
  userId: string | undefined,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  await requirePublishedCommentPost(postId, userId);
  const result = await searchPrisma(prisma.comment, {
    where: { postId, parentCommentId: null, status: 'ACTIVE' },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    limit: 40,
    cursor: null,
    include: {
      ...relations,
      replies: {
        where: { status: 'ACTIVE' },
        take: 1,
        orderBy: { createdAt: 'asc' },
        include: relations,
      },
    },
  });
  signal.throwIfAborted();
  return parseCommentsPage(serializeListValue(await sanitizeNsfwPayload(result)), postId);
}
