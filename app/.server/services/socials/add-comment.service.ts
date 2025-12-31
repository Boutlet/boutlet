import prisma from '~/.server/db/prisma/prisma';
import { NotFoundException } from '~/.server/lib/exceptions';
import { normalizeComment } from '~/.server/lib/normalize-text';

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
      select: { id: true },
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
  return { items: [comment] };
};
