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

export interface PostEditorInitialValue {
  postId?: string | null;
  title?: string | null;
  structure?: PostDocumentV1 | null;
  markdown?: string | null;
  updatedAt?: string | null;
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
