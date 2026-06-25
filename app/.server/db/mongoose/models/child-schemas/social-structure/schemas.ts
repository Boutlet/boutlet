import { Schema } from 'mongoose';

import { PayableToken } from '~/common/config';
import type {
  CodeBlock,
  DividerBlock,
  EmbedBlock,
  HeadingBlock,
  HtmlBlock,
  ImageBlock,
  InlineNode,
  ListBlock,
  ListItem,
  ParagraphBlock,
  PaywallBlock,
  QuoteBlock,
  TableBlock,
  VideoBlock,
} from '~/lib/social-note/types/social-block';

import socialImageSchema from '../social-image';
import socialResourceSchema from '../social-resource';

// Inline
export const inlineNodeSchema = new Schema<InlineNode>(
  {
    type: { type: String, enum: ['text', 'link', 'br', 'mention'], required: true },
    // mention
    handle: String,
    name: String,
    avatarUrl: String,
    // text
    text: String,
    mark: {
      bold: Boolean,
      italic: Boolean,
      underline: Boolean,
      strike: Boolean,
      code: Boolean,
    },
    style: {
      textColor: String,
      backgroundColor: String,
    },
    // link
    href: String,
    title: String,
    children: [{ type: Schema.Types.Mixed }], // 재귀(후처리로 validate)
  },
  { _id: false },
);

// 개별 블록 스키마
export const paragraphBlockSchema = new Schema<ParagraphBlock>(
  { children: { type: [inlineNodeSchema], default: [] } },
  { _id: false },
);
export const headingBlockSchema = new Schema<HeadingBlock>(
  {
    level: { type: Number, enum: [1, 2, 3, 4, 5, 6], required: true },
    children: { type: [inlineNodeSchema], default: [] },
    id: String,
  },
  { _id: false },
);
export const quoteBlockSchema = new Schema<QuoteBlock>(
  {
    children: { type: [inlineNodeSchema], default: [] },
    cite: String,
  },
  { _id: false },
);
export const listItemSchema = new Schema<ListItem>(
  {
    children: { type: [inlineNodeSchema], default: [] },
    checked: Boolean,
    sublists: { type: [{}], default: [] },
  },
  { _id: false },
);
export const listBlockSchema = new Schema<ListBlock>(
  {
    kind: { type: String, enum: ['bullet', 'ordered', 'check'], default: 'bullet' },
    ordered: Boolean,
    start: Number,
    tight: Boolean,
    items: { type: [listItemSchema], default: [] },
  },
  { _id: false },
);
export const codeBlockSchema = new Schema<CodeBlock>(
  { language: String, code: { type: String, required: true }, filename: String },
  { _id: false },
);
export const imageBlockSchema = new Schema<ImageBlock>(
  {
    image: { type: socialImageSchema, required: true },
    alt: String,
    caption: { type: [inlineNodeSchema], default: [] },
    align: { type: String, enum: ['left', 'center', 'right', 'stretch'] },
  },
  { _id: false },
);
export const videoBlockSchema = new Schema<VideoBlock>(
  {
    resource: { type: socialResourceSchema, required: true },
    caption: { type: [inlineNodeSchema], default: [] },
    autoplay: Boolean,
    loop: Boolean,
    muted: Boolean,
    controls: { type: Boolean, default: true },
  },
  { _id: false },
);
export const dividerBlockSchema = new Schema<DividerBlock>({}, { _id: false });
export const htmlBlockSchema = new Schema<HtmlBlock>(
  { html: { type: String, required: true } }, // 저장 전 sanitize 필수
  { _id: false },
);
export const tableBlockSchema = new Schema<TableBlock>(
  {
    headers: [String],
    rows: [[String]],
    caption: { type: [inlineNodeSchema], default: [] },
  },
  { _id: false },
);
export const embedBlockSchema = new Schema<EmbedBlock>(
  {
    provider: {
      type: String,
      enum: ['twitter', 'youtube', 'instagram', 'custom'],
      required: true,
    },
    url: String,
    html: String, // sanitize
    title: String,
    width: Number,
    height: Number,
  },
  { _id: false },
);
const paywallConfigSchema = new Schema(
  {
    price: { type: String, required: true },
    token: { type: String, enum: Object.values(PayableToken), required: true },
    network: { type: String, required: true },
    payTo: { type: String, default: '' },
    title: { type: String, default: '' },
    contentDescription: { type: String, default: '' },
    limitedSale: {
      enabled: { type: Boolean, default: false },
      maxSupply: { type: Number }, // 선착순 N
      saleEndsAt: { type: Date }, // 시간 종료
      reserveSeconds: { type: Number }, // 예약 TTL
    },
  },
  { _id: false },
);
export const paywallBlockSchema = new Schema<PaywallBlock>(
  {
    key: { type: String, required: true },
    config: { type: paywallConfigSchema, required: true },
    contentRef: { type: Schema.Types.ObjectId, ref: 'SocialPaywallContent' },
    preview: { type: [inlineNodeSchema], default: [] },
  },
  { _id: false },
);
