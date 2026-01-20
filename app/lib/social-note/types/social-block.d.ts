import type { ObjectId } from 'mongoose';

export interface SocialImage {
  // 원본
  isPublic: boolean; // 공개 여부
  contentType: string;
  originalKey?: string;
  originalUrl?: string;
  width?: number; // 최대 w1920
  height?: number;
  bytes?: number;
  hash: string;
  blurhash?: string;
  dominantColorHex?: string;
  // 리사이즈
  smallKey?: string; // w480
  smallUrl?: string;
  mediumKey?: string; // w720
  mediumUrl?: string;
  largeKey?: string; // w1080
  largeUrl?: string;
  xLargeKey?: string; // w1440
  xLargeUrl?: string;
  previewKey?: string; // w240
  previewUrl?: string;
}

export interface SocialResource {
  isPublic: boolean; // 공개 여부
  contentType: string;
  key?: string; // 저장소 키(예: S3 객체 키)
  url: string; // 원본/저장소 URL(예: S3/CloudFront)
  width?: number;
  height?: number;
  bytes?: number;
  durationSec?: number; // 비디오
  posterKey?: string; // 비디오 썸네일 저장소 키(예: S3 객체 키)
  posterUrl?: string; // 비디오 썸네일
  meta?: Record<string, unknown>; // EXIF, codec 등
}

export type SocialTextAlignment = 'left' | 'center' | 'right' | 'justify';

export type SocialColorToken =
  | 'default'
  | 'gray'
  | 'brown'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red';

export type SocialInlineStyle = {
  textColor?: SocialColorToken;
  backgroundColor?: SocialColorToken;
};

export type SocialBlockStyle = {
  textAlign?: SocialTextAlignment;
  width?: number;
};

export type InlineMark =
  | { bold?: true; italic?: true; underline?: true; strike?: true; code?: true }
  | undefined;

export type InlineNode =
  | {
      type: 'text';
      text: string;
      mark?: InlineMark;
      style?: SocialStyle;
      handle?: string;
      name?: string;
      avatarUrl?: string;
    }
  | { type: 'link'; href: string; title?: string; children: InlineNode[] }
  | { type: 'br' };

// 비디오/파일 Resource (비디오/파일 등)
export interface VideoResource {
  key?: string; // 저장소 키(예: S3 객체 키)
  url: string; // 원본/저장소 URL(예: S3/CloudFront)
  width?: number;
  height?: number;
  contentType?: string; // video/mp4' 등
  bytes?: number;
  durationSec?: number; // 비디오
  posterUrl?: string; // 비디오 썸네일
  meta?: Record<string, unknown>; // EXIF, codec 등
}

export interface ImageBlock {
  type: 'image';
  image: SocialImage;
  alt?: string;
  caption?: InlineNode[]; // 리치 캡션
  align?: 'left' | 'center' | 'right' | 'stretch';
}

export interface VideoBlock {
  type: 'video';
  resource: SocialResource; // HLS/DASH/MP4 등
  caption?: InlineNode[];
  autoplay?: boolean;
  loop?: boolean;
  muted?: boolean;
  controls?: boolean;
}

export interface ParagraphBlock {
  type: 'paragraph';
  children: InlineNode[]; // 텍스트/링크/인라인코드 등
}

export interface HeadingBlock {
  type: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  children: InlineNode[];
  id?: string; // 앵커 ID
}

export interface QuoteBlock {
  type: 'quote';
  children: InlineNode[]; // 인용 본문
  cite?: string; // 출처 표시
}

export interface CodeBlock {
  type: 'code';
  language?: string; // 'ts','js','bash'...
  code: string;
  filename?: string;
}

export interface ListItem {
  children: InlineNode[];
  checked?: boolean; // 체크리스트용
  sublists?: ListBlock[]; // 하위 리스트
}

export type ListKind = 'bullet' | 'ordered' | 'check';

export interface ListBlock {
  type: 'list';
  kind?: ListKind;
  ordered?: boolean;
  start?: number; // 1기본
  tight?: boolean; // 줄간격
  items: ListItem[];
  style?: SocialStyle;
}

export interface DividerBlock {
  type: 'divider';
}

export interface HtmlBlock {
  type: 'html';
  html: string; // sanitize된 HTML fragment
}

export interface TableBlock {
  type: 'table';
  headers?: string[];
  rows: string[][];
  caption?: InlineNode[];
  style?: SocialStyle;
}

export interface EmbedBlock {
  type: 'embed';
  provider: string;
  url?: string;
  html?: string; // oEmbed로 받은 sanitize된 HTML
  title?: string;
  width?: number;
  height?: number;
}

// * 유료 블록
export type PayableToken = 'USDC' | 'USDT';

export interface PaywallConfig {
  price: string; // decimal string
  token: PayableToken;
  network: string; // 'base' or Network enum string
  payTo: string; // 0x...
  title?: string;
  contentDescription?: string;
}

export interface PaywallBlock {
  type: 'paywall';
  key: string; // BN block id 기반 stable key
  config: PaywallConfig;
  // 유료 내용은 구조에 포함하지 않고 참조만
  contentRef?: ObjectId; // ObjectId string (또는 Schema.Types.ObjectId)
  preview?: InlineNode[]; // (선택) paywall 안내 문구 등
}

export type ContentBlock =
  | ParagraphBlock
  | HeadingBlock
  | QuoteBlock
  | ListBlock
  | CodeBlock
  | ImageBlock
  | VideoBlock
  | DividerBlock
  | HtmlBlock
  | TableBlock
  | EmbedBlock
  | PaywallBlock;

export type SocialBlock<T = ContentBlock> = {
  type: string;
  style?: SocialBlockStyle;
} & T;

export type SocialStructure = { blocks: SocialBlock<ContentBlock>[] };

export type SocialPaywallContent = {
  _id: any;
  socialDocId: any;
  key: string;
  structure: SocialStructure;
  hash?: string;
  createdAt: any;
  updatedAt: any;
};

export type SocialDraft = {
  structure?: SocialStructure;
  updatedAt?: string;
  versionHash?: string;
};

export type PaywallExtracted = {
  key: string;
  config: {
    price: string;
    token: 'USDC' | 'USDT';
    network: string;
    payTo: string;
  };
  structure: SocialStructure;
};

export type SocialStructureWithPaywalls = {
  structure: SocialStructure;
  paywallContents: PaywallExtracted[];
};

export type PaywallContentsByKey = Record<string, SocialPaywallContent | undefined>;

export type PaywallContentPreviewType = 'text' | 'image' | 'image-and-text';

export type PaywallContentPreview = {
  socialDocId: any;
  key: string;
  type: PaywallContentPreviewType;
  // 텍스트 프리뷰일 때
  textSize?: 'sm' | 'lg';
  // 이미지 프리뷰일 때
  blurhash?: string;
  dominantColorHex?: string;
  width?: number;
  height?: number;
};

export type PaywallPreviewsByKey = Record<string, PaywallContentPreview | undefined>;
