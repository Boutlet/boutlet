import type {
  InlineNode,
  PaywallBlock,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';

import type { ClampBlockWeights } from '../utils/post-document-clamp';
import type {
  PostDocumentI18nByBlockId,
  PostI18nLocale,
} from '../utils/post-document-i18n';

export type { PostDocumentI18nByBlockId, PostI18nLocale };

export interface RenderFileVariant {
  key?: string | null;
  url?: string | null;
  mimeType?: string | null;
  bytes?: number | null;
  width?: number | null;
  height?: number | null;
}

export interface RenderFileCache {
  version?: number;
  original?: {
    key?: string | null;
    url?: string | null;
    mimeType?: string | null;
    bytes?: number | null;
    width?: number | null;
    height?: number | null;
    blurhash?: string | null;
    dominantColorHex?: string | null;
  } | null;
  imageVariants?: {
    small?: RenderFileVariant | null;
    medium?: RenderFileVariant | null;
    large?: RenderFileVariant | null;
    xlarge?: RenderFileVariant | null;
  } | null;
  preview?: RenderFileVariant | null;
  thumbnail?: {
    sm?: RenderFileVariant | null;
    md?: RenderFileVariant | null;
    lg?: RenderFileVariant | null;
  } | null;
  video?: any;
}

export interface RenderFile {
  id: string;
  mimeType: string | null;
  publicUrl: string | null;
  renderCache: RenderFileCache | null;
  width?: number | null;
  height?: number | null;
  blurhash?: string | null;
  dominantColorHex?: string | null;
}

export type RenderFilesById = Record<string, RenderFile>;
export type RenderCodeHtmlsById = Record<string, string>;
export type RenderPaywallsByKey = Record<string, DraftBundlePaywall>;
export type RenderLockedPaywallsByKey = Record<string, LockedPaywall>;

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

export interface PostBlockRendererProps {
  block: PostBlock;
  filesById?: RenderFilesById;
  codeHtmlsById?: RenderCodeHtmlsById;
  paywallsByKey?: RenderPaywallsByKey;
  lockedPaywallsByKey?: RenderLockedPaywallsByKey;
  imageMaxHeight?: number;
  linkPreviewImageMaxHeight?: number;
  clampEnabled?: boolean;
  clampTableMaxHeight?: number;
  clampCodeMaxHeight?: number;
  onImageFullscreen?: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
  className?: string;
  paidPreviewClassName?: string;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
  postLang?: string | null;
  userPostsType?: 'link' | 'sheet' | 'none';
  isFirstDocumentBlock?: boolean;
  headingSize?: 'normal' | 'feed';
}

export interface PostDocumentRendererProps {
  document: PostDocumentV1;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  postLang?: string | null;
  /** URL 등에서 지정한 locale (있으면 쿠키 언어보다 우선) */
  locale?: PostI18nLocale | null;
  filesById?: RenderFilesById;
  codeHtmlsById?: RenderCodeHtmlsById;
  paywallsByKey?: RenderPaywallsByKey;
  lockedPaywallsByKey?: RenderLockedPaywallsByKey;
  imageMaxHeight?: number;
  linkPreviewImageMaxHeight?: number;
  onImageFullscreen?: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
  clampEnabled?: boolean;
  clampTextLines?: number;
  clampBaseLinePx?: number;
  clampBlockLineWeights?: ClampBlockWeights;
  clampTableMaxHeight?: number;
  clampCodeMaxHeight?: number;
  clampLoadingPulse?: boolean;
  showExpand?: boolean;
  userPostsType?: 'link' | 'sheet' | 'none';
  className?: string;
  paidPreviewClassName?: string;
  headingSize?: 'normal' | 'feed';
}

export interface InlineRendererProps {
  nodes?: InlineNode[];
  className?: string;
}
