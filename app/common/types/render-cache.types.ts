export interface AvatarRenderCache {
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

  generatedAt?: string;
}

export interface FileRenderCache {
  version: 1;
  original?: {
    key?: string | null;
    url?: string | null;
    width?: number | null;
    height?: number | null;
    mimeType?: string | null;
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
    small?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    } | null;
    medium?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    } | null;
    large?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    } | null;
    xlarge?: {
      key?: string | null;
      url?: string | null;
      width?: number | null;
      height?: number | null;
    } | null;
  } | null;

  generatedAt?: string | null;
}
