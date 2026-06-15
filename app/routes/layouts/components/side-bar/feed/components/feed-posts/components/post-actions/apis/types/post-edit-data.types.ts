import type { UserFileAttachmentRole } from '@prisma/client';

import type { DraftBundleLinkPreview } from '~/lib/api/posts/types/post.types';
import type {
  RenderFilesById,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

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
  filesById: RenderFilesById;
  linkPreviewsById?: Record<string, DraftBundleLinkPreview>;
  paywallsByKey: RenderPaywallsByKey;
  attachments: {
    id: string;
    fileId: string;
    blockId: string | null;
    role: UserFileAttachmentRole;
    sortOrder: number;
  }[];
};
