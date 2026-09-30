export interface FileNsfwMetadata {
  nsfwStatus?: 'PENDING' | 'ALLOWED' | 'REVIEW' | 'FAILED' | 'BLOCKED' | null;
  blockedReason?: 'NSFW' | null;
}

export interface AvatarRenderCache extends FileNsfwMetadata {
  version: number;
  original?: {
    key?: string | null;
    url?: string | null;
    width?: number | null;
    height?: number | null;
    blurhash?: string | null;
    dominantColorHex?: string | null;
  };
  derivatives?: {
    xs?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    };
    sm?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    };
    md?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    };
    lg?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    };
  };
  crop?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  generatedAt?: string;
}

interface FileImageVariant {
  key: string | null;
  url: string | null;
  mimeType: string;
  bytes: number;
  width: number;
  height: number;
}

export interface FileRenderCache extends FileNsfwMetadata {
  version: 1;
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

  preview?: {
    key?: string | null;
    url?: string | null;
    width?: number | null;
    height?: number | null;
  } | null;

  thumbnails?: {
    sm?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    } | null;
    md?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    } | null;
    lg?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    } | null;
  } | null;

  imageVariants?: {
    small?: FileImageVariant | null;
    medium?: FileImageVariant | null;
    large?: FileImageVariant | null;
    xlarge?: FileImageVariant | null;
  } | null;

  generatedAt?: string | null;
}
