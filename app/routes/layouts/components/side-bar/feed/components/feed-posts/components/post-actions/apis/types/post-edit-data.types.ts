import type { UserFileAttachmentRole } from '@prisma/client';

export type PostEditDataResponse = {
  post: {
    id: string;
    title: string | null;
    updatedAt: string;
    publishedAt: string | null;
    lastEditedAt: string | null;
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
    role: UserFileAttachmentRole;
    sortOrder: number;
  }[];
};
