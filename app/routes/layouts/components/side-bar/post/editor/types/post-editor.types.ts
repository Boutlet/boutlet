import type { UserFileAttachmentRole } from '@prisma/client';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

export type PostMentionSourceInput = 'TITLE' | 'CONTENT';

export interface ClientAvatarPreview {
  id: string;
  blurhash?: string | null;
  renderCache?: {
    derivatives?: {
      xs?: { url?: string | null } | null;
      sm?: { url?: string | null } | null;
      md?: { url?: string | null } | null;
      lg?: { url?: string | null } | null;
    } | null;
    original?: {
      url?: string | null;
    } | null;
  } | null;
}

export interface MentionUserCandidate {
  id: string; // user id
  handle: string;
  displayName: string;
  currentAvatar?: ClientAvatarPreview | null;
}

export interface MentionSuggestionItem {
  key?: string;
  title: string;
  user: MentionUserCandidate;
  onItemClick: () => void;
}

export interface PostEditorMentionInput {
  handle: string;
  blockId?: string;
  source: PostMentionSourceInput;
}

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

export interface PostEditorInitialValue {
  postId?: string | null;
  updatedAt?: string | null;
  structure?: PostDocumentV1 | null;
  filesById?: Record<string, DraftBundleFile>;
  attachments?: DraftBundleAttachment[];
}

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
