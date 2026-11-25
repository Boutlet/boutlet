import type { ReactNode, Ref } from 'react';

import type {
  InlineNode,
  PaywallBlock,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import type {
  SocialEmbedPreview,
  SocialEmbedPreviewState,
} from '~/components/ui/patterns/social-embed/social-embed.types';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';

import type {
  PostDocumentI18nByBlockId,
  PostI18nLocale,
} from '../utils/post-document-i18n';
import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLinkPreviewsById,
} from './post-renderer-resources.types';

export type { PostDocumentI18nByBlockId, PostI18nLocale };
export type * from './post-renderer-resources.types';

export type RenderPaywallsByKey = Record<string, DraftBundlePaywall>;
export type RenderLockedPaywallsByKey = Record<string, LockedPaywall>;

export interface PostRenderAssets {
  filesById?: RenderFilesById;
  codeHtmlsById?: RenderCodeHtmlsById;
  linkPreviewsById?: RenderLinkPreviewsById;
}

export interface PostMediaOptions {
  maxHeight?: number;
  linkPreviewMaxHeight?: number;
  /** Overrides the built-in image lightbox when provided. */
  onImageFullscreen?: (image: { url: string; fileId: string }) => void;
  /** Update assets.filesById after refreshing the signed URL. */
  onRefreshFile?: (fileId: string) => Promise<void> | void;
}

export interface PostContentTranslation {
  byBlockId?: PostDocumentI18nByBlockId | null;
  postLang?: string | null;
  /** Explicit content locale. Omit to show the original document. */
  locale?: PostI18nLocale | null;
}

export interface PostPresentationOptions {
  variant?: 'article' | 'feed';
  /** Docs examples retain post typography without becoming document headings. */
  headingMode?: 'semantic' | 'visual';
  mentionMode?: 'link' | 'none';
  /** Feed widget clicks open this post detail path. Omit for interactive standalone previews. */
  feedEmbedLinkTo?: string;
  /** Auto uses server HTML first, then visible-only browser highlighting. */
  codeHighlight?: 'auto' | 'plain';
}

export interface PostClampOptions {
  /** A mixed-content line budget, not a fixed pixel height. Defaults to 5. */
  lines?: number;
  blockMaxHeight?: {
    table?: number;
    code?: number;
  };
  showExpand?: boolean;
  /** Controlled expansion. Keep this outside virtual rows to restore it on remount. */
  expanded?: boolean;
  /** Called when the document requests expansion, including keyboard focus. */
  onExpandedChange?: (expanded: boolean) => void;
}

/** Existing Paywall data, forwarded without changing its access or payment behavior. */
export interface ExistingPaywallOptions {
  byKey?: RenderPaywallsByKey;
  lockedByKey?: RenderLockedPaywallsByKey;
  previewClassName?: string;
}

export interface PostRenderOptions {
  assets?: PostRenderAssets;
  media?: PostMediaOptions;
  translation?: PostContentTranslation;
  presentation?: PostPresentationOptions;
  paywall?: ExistingPaywallOptions;
}

export interface PostBlockRendererProps extends PostRenderOptions {
  block: PostBlock;
  className?: string;
  isFirstDocumentBlock?: boolean;
  /** Internal: only pure text/code/table bodies are mounted for clamp measurement. */
  measurement?: boolean;
  clip?: { maxHeight: number };
  /** Internal: social widgets are clipped only in an expandable feed preview, never for measurement. */
  socialPreview?: SocialEmbedPreview;
  onSocialPreviewStateChange?: (state: SocialEmbedPreviewState) => void;
}

export interface PostDocumentRendererProps extends PostRenderOptions {
  document: PostDocumentV1;
  /** Private documents can require approval before mounting external widgets. */
  wrapBlock?: (block: PostBlock, content: ReactNode) => ReactNode;
  /** Actual visible body; excludes expansion controls and offscreen measurements. */
  bodyRef?: Ref<HTMLDivElement>;
  onContentStateChange?: (state: {
    ready: boolean;
    truncated: boolean;
    expanded: boolean;
  }) => void;
  clamp?: false | PostClampOptions;
  /** Applied only to the document root. */
  className?: string;
}

export type RenderUnit =
  | {
      kind: 'block';
      id: string;
      block: PostBlock;
    }
  | {
      kind: 'paywall-group';
      id: string;
      paywallBlock: PaywallBlock;
      paywall: DraftBundlePaywall;
      children: PostBlock[];
    };

export interface InlineRendererProps {
  nodes?: InlineNode[];
  className?: string;
}
