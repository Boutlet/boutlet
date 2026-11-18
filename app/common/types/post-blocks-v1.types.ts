import type { PayableToken } from '../config';
import type { Network } from '../network';

export type PostDocumentV1 = {
  version: 1;
  blocks: PostBlock[];
};

export type BlockBase = {
  id: string;
  type:
    | 'paragraph'
    | 'heading'
    | 'quote'
    | 'code'
    | 'list'
    | 'image'
    | 'imageCarousel'
    | 'video'
    | 'divider'
    | 'html'
    | 'table'
    | 'embed'
    | 'linkPreview'
    | 'paidService'
    | 'cryptoTicker'
    | 'paywall';
  props?: {
    textAlign?: 'left' | 'center' | 'right' | 'justify';
    width?: number;
  };
};

export type InlineMark = {
  bold?: true;
  italic?: true;
  underline?: true;
  strike?: true;
  code?: true;
};

export type InlineStyle = {
  textColor?: string;
  backgroundColor?: string;
};

export type InlineNode =
  | {
      type: 'text';
      text: string;
      marks?: InlineMark;
      style?: InlineStyle;
    }
  | {
      type: 'link';
      href: string;
      title?: string;
      children: InlineNode[];
    }
  | {
      type: 'mention';
      userId?: string;
      handle: string;
      label?: string;
    }
  | {
      type: 'br';
    };

export type ParagraphBlock = BlockBase & {
  type: 'paragraph';
  content: InlineNode[];
};

export type HeadingBlock = BlockBase & {
  type: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  content: InlineNode[];
  anchorId?: string;
};

export type QuoteBlock = BlockBase & {
  type: 'quote';
  content: InlineNode[];
  cite?: string;
};

export type CodeBlock = BlockBase & {
  type: 'code';
  language?: string;
  code: string;
  filename?: string;
};

export type DividerBlock = BlockBase & {
  type: 'divider';
};

export type ListKind = 'bullet' | 'ordered' | 'check';

export type ListItem = {
  id: string;
  content: InlineNode[];
  checked?: boolean;
  children?: ListItem[];
};

export type ListBlock = BlockBase & {
  type: 'list';
  kind: ListKind;
  start?: number;
  tight?: boolean;
  items: ListItem[];
};

export type TableCellProps = {
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  backgroundColor?: string;
  textColor?: string;
  colspan?: number;
  rowspan?: number;
};

export type TableCell = {
  content: InlineNode[];
  props?: TableCellProps;
};

export type TableRow = {
  cells: TableCell[];
};

export type TableBlock = BlockBase & {
  type: 'table';
  columnWidths?: Array<number | null>;
  headers?: TableCell[];
  rows: TableRow[];
  caption?: InlineNode[];
};

export type HtmlBlock = BlockBase & {
  type: 'html';
  html: string;
};

export type EmbedBlock = BlockBase & {
  type: 'embed';
  provider:
    | 'x'
    | 'youtube'
    | 'threads'
    | 'instagram'
    | 'google-workspace'
    | 'notion'
    | 'custom';
  url?: string;
  videoId?: string;
  startSeconds?: number;
  statusId?: string;
  shortcode?: string;
  instagramKind?: 'post' | 'reel';
  workspaceService?: 'docs' | 'sheets' | 'slides' | 'forms' | 'calendar' | 'drive';
  workspaceKind?: 'chart';
  documentId?: string;
  workspaceAspectRatio?: '16:9' | '4:3';
  html?: string;
  title?: string;
  width?: number;
  height?: number;
};

export type ImageBlock = BlockBase & {
  type: 'image';
  fileId: string;
  alt?: string;
  caption?: InlineNode[];
  align?: 'left' | 'center' | 'right' | 'stretch';
};

export const IMAGE_CAROUSEL_MAX_ITEMS = 20;

export type ImageCarouselItem = {
  id: string;
  fileId: string;
  alt?: string;
  caption?: InlineNode[];
};

export type ImageCarouselBlock = BlockBase & {
  type: 'imageCarousel';
  items: ImageCarouselItem[];
  align?: 'left' | 'center' | 'right' | 'stretch';
};

export type VideoBlock = BlockBase & {
  type: 'video';
  fileId: string;
  caption?: InlineNode[];
  showPreview?: boolean;
  autoplay?: boolean;
  loop?: boolean;
  muted?: boolean;
  controls?: boolean;
};

export type LinkPreviewStatus = 'pending' | 'success' | 'failed' | 'blocked';

export type LinkPreviewImage = {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
};

export type LinkPreviewBlock = BlockBase & {
  type: 'linkPreview';
  url: string;
  linkPreviewId?: string;
  urlHash?: string;
  title?: string;
  description?: string;
  siteName?: string;
  faviconUrl?: string;
  image?: LinkPreviewImage;
  status?: LinkPreviewStatus;
  fetchedAt?: string; // ISO datetime
  edited?: boolean;
};

/** A live market widget stores identity, never a quote or third-party markup. */
export type PaidServiceBlock = BlockBase & {
  type: 'paidService';
  serviceId: string;
  planId?: string;
};

export type CryptoTickerBlock = BlockBase & {
  type: 'cryptoTicker';
  assetSlug: string;
  symbol: string;
};

export type PaywallOption = {
  label?: string;
  network: Network;
  token: PayableToken;
  price: string; // decimal string for editor input
  payTo: string;
  settlementMethod?: 'x402' | string;
  isDefault?: boolean;
};

export type PaywallSalePolicy = {
  limitedSaleEnabled?: boolean;
  maxSupply?: number;
  saleEndsAt?: string | null; // ISO datetime; null explicitly removes the deadline
  freeUnlockAfterSale?: boolean;
  reserveSeconds?: number;
};

export type PaywallConfig = {
  title?: string;
  description?: string;
  sale?: PaywallSalePolicy;
  options: PaywallOption[];
};

export type NonPaywallPostBlock =
  | ParagraphBlock
  | HeadingBlock
  | QuoteBlock
  | ListBlock
  | CodeBlock
  | ImageBlock
  | ImageCarouselBlock
  | VideoBlock
  | DividerBlock
  | HtmlBlock
  | TableBlock
  | LinkPreviewBlock
  | EmbedBlock
  | CryptoTickerBlock
  | PaidServiceBlock;

export type PaywallBlock = BlockBase & {
  type: 'paywall';
  key: string;
  preview?: InlineNode[];
};

export type PostBlock = NonPaywallPostBlock | PaywallBlock;
