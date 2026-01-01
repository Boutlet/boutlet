import prisma from '~/.server/db/prisma/prisma';
import { NotFoundException } from '~/.server/lib/exceptions';
import { normalizeComment } from '~/.server/lib/normalize-text';
import { addQueue } from '~/.server/lib/stream/queue';
import { StreamTopic } from '~/common/stream-topics';

interface AddCommentArgs {
  userId: string;
  socialId: string;
  content: string;
}

export const addComment = async ({ userId, socialId, content }: AddCommentArgs) => {
  const [user, social] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    }),
    prisma.social.findUnique({
      where: { id: socialId },
      select: { id: true, docId: true },
    }),
  ]);
  if (!user) {
    throw new NotFoundException('User not found');
  }
  if (!social) {
    throw new NotFoundException('Social post not found');
  }

  const comment = await prisma.$transaction(async (tx) => {
    const created = await tx.comment.create({
      data: {
        socialId,
        content: normalizeComment(content),
        authorId: userId,
      },
      include: {
        author: {
          include: {
            currentAvatar: true,
          },
        },
      },
    });
    await tx.social.update({
      where: { id: socialId },
      data: { commentCount: { increment: 1 } },
    });
    return created;
  });

  // 스트림 큐 추가
  await addQueue({
    topic: StreamTopic.SOCIAL_COMMENT_ADDED,
    data: {
      socialId: social.id,
      socialDocId: social.docId,
      commentId: comment.id,
      userId: user.id,
    },
  });

  return { items: [comment] };
};
