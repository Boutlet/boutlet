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

export interface PostEditorInitialFile {
  id: string;
  mimeType?: string | null;
  publicUrl?: string | null;
  renderCache?: unknown | null;
  width?: number | null;
  height?: number | null;
  blurhash?: string | null;
  dominantColorHex?: string | null;
  status?: string | null;
}

export interface PostEditorInitialAttachment {
  id: string;
  fileId: string;
  blockId?: string | null;
  role: string;
  sortOrder: number;
}

export interface PostEditorInitialValue {
  postId?: string | null;
  updatedAt?: string | null;
  structure?: PostDocumentV1 | null;
  filesById?: Record<string, PostEditorInitialFile>;
  attachments?: PostEditorInitialAttachment[];
}

export interface PostEditorSaveInput {
  postId?: string;
  title?: string | null;
  structure: PostDocumentV1;
  markdown: string;
  previewText: string;
  contentText: string;
  mentions: PostEditorMentionInput[];
}

export interface PostEditorSaveResult {
  postId: string;
  updatedAt: string;
}
