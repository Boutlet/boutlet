import { PostStatus, UserFileAttachmentTargetType } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

type LatestPostDraftResult = {
  draft: {
    id: string;
    title: string | null;
    updatedAt: Date;
    document: {
      structure: unknown;
      markdown: string | null;
    } | null;
  } | null;

  filesById: Record<
    string,
    {
      id: string;
      mimeType: string | null;
      publicUrl: string | null;
      renderCache: unknown | null;
    }
  >;

  attachments: {
    id: string;
    fileId: string;
    blockId: string | null;
    role: string;
    sortOrder: number;
  }[];
};

export const findLatestPostDraft = async (
  authorId: string,
): Promise<LatestPostDraftResult> => {
  const draft = await prisma.post.findFirst({
    where: {
      authorId,
      status: PostStatus.DRAFT,
      deletedAt: null,
    },
    orderBy: {
      updatedAt: 'desc',
    },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      contentText: true,
      previewText: true,
      thumbnailFileId: true,
      document: {
        select: {
          structure: true,
          markdown: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!draft) {
    return {
      draft: null,
      filesById: {},
      attachments: [],
    };
  }

  const attachments = await prisma.userFileAttachment.findMany({
    where: {
      targetType: UserFileAttachmentTargetType.POST,
      targetId: draft.id,
      isActive: true,
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      fileId: true,
      blockId: true,
      role: true,
      sortOrder: true,
      file: {
        select: {
          id: true,
          mimeType: true,
          publicUrl: true,
          renderCache: true,
          width: true,
          height: true,
          blurhash: true,
          dominantColorHex: true,
          status: true,
        },
      },
    },
  });

  const filesById = Object.fromEntries(
    attachments.map((attachment) => [
      attachment.file.id,
      {
        id: attachment.file.id,
        mimeType: attachment.file.mimeType,
        publicUrl: attachment.file.publicUrl,
        renderCache: attachment.file.renderCache,
        width: attachment.file.width,
        height: attachment.file.height,
        blurhash: attachment.file.blurhash,
        dominantColorHex: attachment.file.dominantColorHex,
        status: attachment.file.status,
      },
    ]),
  );

  return {
    draft,
    filesById,
    attachments: attachments.map((attachment) => ({
      id: attachment.id,
      fileId: attachment.fileId,
      blockId: attachment.blockId,
      role: attachment.role,
      sortOrder: attachment.sortOrder,
    })),
  };
};
