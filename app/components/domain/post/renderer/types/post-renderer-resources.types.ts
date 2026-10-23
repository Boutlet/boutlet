import type { FileNsfwMetadata } from '~/common/types/render-cache.types';

export type RenderFileNsfwMetadata = FileNsfwMetadata;

export interface RenderFileVariant {
  key?: string | null;
  url?: string | null;
  mimeType?: string | null;
  bytes?: number | null;
  width?: number | null;
  height?: number | null;
}

export interface RenderFileCache extends RenderFileNsfwMetadata {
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
  videoVariants?: Record<string, RenderFileVariant | null> | null;
  /** Current API spelling; thumbnail remains supported for existing documents. */
  thumbnails?: RenderFileCache['thumbnail'];
}

export interface RenderFile extends RenderFileNsfwMetadata {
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

/** Server-owned link metadata supplies resolved destinations and card fields. */
export type RenderLinkPreview = {
  url: string;
  normalizedUrl: string;
  status: string;
  title?: string | null;
  description?: string | null;
  image?: string | null;
  siteName?: string | null;
  favicon?: string | null;
};
export type RenderLinkPreviewsById = Record<string, RenderLinkPreview>;
