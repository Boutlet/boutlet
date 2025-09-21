import { Schema } from 'mongoose';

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
  QuoteBlock,
  Resource,
  TableBlock,
  VideoBlock,
} from './types';

// 공통 리소스
export const resourceSchema = new Schema<Resource>(
  {
    url: { type: String, required: true },
    width: Number,
    height: Number,
    mime: String,
    sizeBytes: Number,
    durationSec: Number,
    posterUrl: String,
    variants: [
      {
        url: { type: String, required: true },
        width: Number,
        height: Number,
        mime: String,
      },
    ],
    meta: Schema.Types.Mixed,
  },
  { _id: false },
);

// Inline
export const inlineNodeSchema = new Schema<InlineNode>(
  {
    type: { type: String, enum: ['text', 'link', 'br'], required: true },
    // text
    text: String,
    mark: {
      bold: Boolean,
      italic: Boolean,
      underline: Boolean,
      strike: Boolean,
      code: Boolean,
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
  { children: { type: [inlineNodeSchema], default: [] } },
  { _id: false },
);
export const listBlockSchema = new Schema<ListBlock>(
  {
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
    resource: { type: resourceSchema, required: true },
    alt: String,
    caption: { type: [inlineNodeSchema], default: [] },
    align: { type: String, enum: ['start', 'center', 'end', 'stretch'] },
  },
  { _id: false },
);
export const videoBlockSchema = new Schema<VideoBlock>(
  {
    resource: { type: resourceSchema, required: true },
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
