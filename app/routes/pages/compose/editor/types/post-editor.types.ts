import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type {
  DraftBundleAttachment,
  DraftBundleDraft,
  DraftBundleFile,
  DraftBundleLinkPreview,
  DraftBundlePaywall,
} from '~/lib/api/posts/types/post.types';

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
  updatedAt?: string | null;
  accessMode?: DraftBundleDraft['accessMode'];
  premiumPaywall?: DraftBundlePaywall | null;
  structure?: PostDocumentV1 | null;
  filesById?: Record<string, DraftBundleFile>;
  linkPreviewsById?: Record<string, DraftBundleLinkPreview>;
  paywallsByKey?: Record<string, DraftBundlePaywall>;
  attachments?: DraftBundleAttachment[];
}
