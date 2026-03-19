import type { UserFileAttachmentRole } from '@prisma/client';

import type { SafePost } from '~/common/types/data.types';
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
  post: SafePost | null;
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
  post: SafePost | null;
  filesById: Record<string, DraftBundleFile>;
};

export type FindPostResult = {
  post: SafePost | null;
  filesById: Record<string, DraftBundleFile>;
};
