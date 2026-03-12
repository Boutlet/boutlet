import type {
  InlineNode,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';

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
  videoVariants?: Record<string, RenderFileVariant | null> | null;
}

export interface RenderFile {
  id: string;
  mimeType: string | null;
  publicUrl: string | null;
  renderCache: RenderFileCache | null;
}

export type RenderFilesById = Record<string, RenderFile>;

export interface PostBlockRendererProps {
  block: PostBlock;
  filesById?: RenderFilesById;
  onImageFullscreen?: (url: string) => void;
  className?: string;
}

export interface PostDocumentRendererProps {
  document: PostDocumentV1;
  filesById?: RenderFilesById;
  onImageFullscreen?: (url: string) => void;
  className?: string;
}

export interface InlineRendererProps {
  nodes?: InlineNode[];
  className?: string;
}
