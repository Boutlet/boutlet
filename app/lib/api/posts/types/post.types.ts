import type { UserFileAttachmentRole } from '@prisma/client';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

export type DraftBundleFile = {
  id: string;
  mimeType: string | null;
  publicUrl: string | null;
  renderCache: unknown | null;
};

export type DraftBundleAttachment = {
  id: string;
  fileId: string;
  blockId: string | null;
  role: UserFileAttachmentRole;
  sortOrder: number;
};

export type DraftBundleDraft = {
  id: string;
  title: string | null;
  updatedAt: string;
  document: {
    structure: PostDocumentV1 | null;
    markdown: string | null;
  } | null;
};

export type DraftBundleResult = {
  draft: DraftBundleDraft | null;
  filesById: Record<string, DraftBundleFile>;
  attachments: DraftBundleAttachment[];
};

export type UpsertPostContentResult = {
  postId: string;
  updatedAt: string;
  draft: DraftBundleDraft | null;
  filesById: Record<string, DraftBundleFile>;
  attachments: DraftBundleAttachment[];
};

export type DeletePostResult = {
  postId: string;
  status: string;
  updatedAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
};

export type PublishPostResult = {
  postId: string;
  status: string;
  publishedAt: string | null;
  updatedAt: string;
  lang: string;
  langDetails: string;
  mentionCount: number;
};
