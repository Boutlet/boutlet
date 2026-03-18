import { prisma } from '~/.server/db/prisma/prisma';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import { collectFileIdsFromStructure } from './utils/collect-file-ids';

export const findPostDetails = async (postId: string) => {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      author: {
        select: {
          id: true,
          kind: true,
          email: true,
          displayName: true,
          handle: true,
          currentAvatar: {
            select: { renderCache: true },
          },
        },
      },
      document: true,
      reactions: {
        select: {
          userId: true,
          kind: true,
        },
      },
    },
  });

  const fileIds = collectFileIdsFromStructure(
    (post as any).document?.structure as PostDocumentV1 | null,
  );

  const files =
    fileIds.length > 0
      ? await prisma.userFile.findMany({
          where: {
            id: { in: fileIds },
            deletedAt: null,
          },
          select: {
            id: true,
            mimeType: true,
            publicUrl: true,
            renderCache: true,
          },
        })
      : [];

  const filesById = Object.fromEntries(files.map((file) => [file.id, file]));

  return {
    post,
    filesById,
  };
};
