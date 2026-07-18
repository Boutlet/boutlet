import { z } from 'zod';

import type {
  BlockBase,
  CodeBlock,
  DividerBlock,
  EmbedBlock,
  HeadingBlock,
  HtmlBlock,
  ImageBlock,
  InlineMark,
  InlineNode,
  InlineStyle,
  LinkPreviewBlock,
  LinkPreviewImage,
  ListBlock,
  ListItem,
  ParagraphBlock,
  PaywallBlock,
  PostBlock,
  PostDocumentV1,
  QuoteBlock,
  TableBlock,
  TableCell,
  TableCellProps,
  TableRow,
  VideoBlock,
} from '~/common/types/post-blocks-v1.types.ts';

// -------------------------------------
// shared small schemas
// -------------------------------------

export const inlineMarkSchema: z.ZodType<InlineMark> = z.object({
  bold: z.literal(true).optional(),
  italic: z.literal(true).optional(),
  underline: z.literal(true).optional(),
  strike: z.literal(true).optional(),
  code: z.literal(true).optional(),
});

export const inlineStyleSchema: z.ZodType<InlineStyle> = z.object({
  textColor: z.string().min(1).optional(),
  backgroundColor: z.string().min(1).optional(),
});

export const blockBasePropsSchema = z.object({
  textAlign: z.enum(['left', 'center', 'right', 'justify']).optional(),
  width: z.number().finite().positive().optional(),
});

export const blockBaseSchema: z.ZodType<BlockBase> = z.object({
  id: z.string().min(1),
  type: z.enum([
    'paragraph',
    'heading',
    'quote',
    'code',
    'list',
    'image',
    'video',
    'divider',
    'html',
    'table',
    'embed',
    'linkPreview',
    'paywall',
  ]),
  props: blockBasePropsSchema.optional(),
});

// -------------------------------------
// inline node schemas
// -------------------------------------

export const textInlineNodeSchema = z.object({
  type: z.literal('text'),
  text: z.string(),
  marks: inlineMarkSchema.optional(),
  style: inlineStyleSchema.optional(),
});

export const brInlineNodeSchema = z.object({
  type: z.literal('br'),
});

export const mentionInlineNodeSchema = z.object({
  type: z.literal('mention'),
  userId: z.string().min(1).optional(),
  handle: z.string().min(1),
  label: z.string().optional(),
});

export const inlineNodeSchema: z.ZodType<InlineNode> = z.lazy(() =>
  z.union([
    textInlineNodeSchema,
    z.object({
      type: z.literal('link'),
      href: z.string().url(),
      title: z.string().optional(),
      children: z.array(inlineNodeSchema),
    }),
    mentionInlineNodeSchema,
    brInlineNodeSchema,
  ]),
);

// -------------------------------------
// list schemas
// -------------------------------------

export const listItemSchema: z.ZodType<ListItem> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    content: z.array(inlineNodeSchema),
    checked: z.boolean().optional(),
    children: z.array(listItemSchema).optional(),
  }),
);

// -------------------------------------
// table schemas
// -------------------------------------

export const tableCellPropsSchema: z.ZodType<TableCellProps> = z.object({
  textAlign: z.enum(['left', 'center', 'right', 'justify']).optional(),
  backgroundColor: z.string().min(1).optional(),
  textColor: z.string().min(1).optional(),
  colspan: z.number().int().positive().optional(),
  rowspan: z.number().int().positive().optional(),
});

export const tableCellSchema: z.ZodType<TableCell> = z.object({
  content: z.array(inlineNodeSchema),
  props: tableCellPropsSchema.optional(),
});

export const tableRowSchema: z.ZodType<TableRow> = z.object({
  cells: z.array(tableCellSchema),
});

// -------------------------------------
// block schemas
// -------------------------------------

export const paragraphBlockSchema: z.ZodType<ParagraphBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('paragraph'),
  props: blockBasePropsSchema.optional(),
  content: z.array(inlineNodeSchema),
});

const headingLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const headingBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal('heading'),
  props: blockBasePropsSchema.optional(),
  level: headingLevelSchema,
  content: z.array(inlineNodeSchema),
  anchorId: z.string().optional(),
}) as any as z.ZodType<HeadingBlock>;

export const quoteBlockSchema: z.ZodType<QuoteBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('quote'),
  props: blockBasePropsSchema.optional(),
  content: z.array(inlineNodeSchema),
  cite: z.string().optional(),
});

export const codeBlockSchema: z.ZodType<CodeBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('code'),
  props: blockBasePropsSchema.optional(),
  language: z.string().optional(),
  code: z.string(),
  filename: z.string().optional(),
});

export const dividerBlockSchema: z.ZodType<DividerBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('divider'),
  props: blockBasePropsSchema.optional(),
});

export const listBlockSchema: z.ZodType<ListBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('list'),
  props: blockBasePropsSchema.optional(),
  kind: z.enum(['bullet', 'ordered', 'check']),
  start: z.number().int().positive().optional(),
  tight: z.boolean().optional(),
  items: z.array(listItemSchema),
});

export const tableBlockSchema: z.ZodType<TableBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('table'),
  props: blockBasePropsSchema.optional(),
  columnWidths: z.array(z.union([z.number().finite().positive(), z.null()])).optional(),
  headers: z.array(tableCellSchema).optional(),
  rows: z.array(tableRowSchema),
  caption: z.array(inlineNodeSchema).optional(),
});

export const htmlBlockSchema: z.ZodType<HtmlBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('html'),
  props: blockBasePropsSchema.optional(),
  html: z.string(),
});

export const embedBlockSchema: z.ZodType<EmbedBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('embed'),
  props: blockBasePropsSchema.optional(),
  provider: z.enum(['x', 'youtube', 'instagram', 'custom']),
  url: z.string().url().optional(),
  html: z.string().optional(),
  title: z.string().optional(),
  width: z.number().finite().positive().optional(),
  height: z.number().finite().positive().optional(),
});

export const imageBlockSchema: z.ZodType<ImageBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('image'),
  props: blockBasePropsSchema.optional(),
  fileId: z.string().min(1),
  alt: z.string().optional(),
  caption: z.array(inlineNodeSchema).optional(),
  align: z.enum(['left', 'center', 'right', 'stretch']).optional(),
});

export const videoBlockSchema: z.ZodType<VideoBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('video'),
  props: blockBasePropsSchema.optional(),
  fileId: z.string().min(1),
  caption: z.array(inlineNodeSchema).optional(),
  showPreview: z.boolean().optional(),
  autoplay: z.boolean().optional(),
  loop: z.boolean().optional(),
  muted: z.boolean().optional(),
  controls: z.boolean().optional(),
});

export const linkPreviewImageSchema: z.ZodType<LinkPreviewImage> = z.object({
  url: z.string().min(1),
  width: z.number().finite().positive().optional(),
  height: z.number().finite().positive().optional(),
  alt: z.string().optional(),
});

export const linkPreviewBlockSchema: z.ZodType<LinkPreviewBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('linkPreview'),
  props: blockBasePropsSchema.optional(),
  url: z.string().min(1),
  linkPreviewId: z.string().optional(),
  urlHash: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  siteName: z.string().optional(),
  faviconUrl: z.string().optional(),
  image: linkPreviewImageSchema.optional(),
  status: z.enum(['pending', 'success', 'failed', 'blocked']).optional(),
  fetchedAt: z.string().optional(),
  edited: z.boolean().optional(),
});

export const paywallBlockSchema: z.ZodType<PaywallBlock> = z.object({
  id: z.string().min(1),
  type: z.literal('paywall'),
  props: blockBasePropsSchema.optional(),
  key: z.string().min(1),
  preview: z.array(inlineNodeSchema).optional(),
});

export const postBlockSchema: z.ZodType<PostBlock> = z.union([
  paragraphBlockSchema,
  headingBlockSchema,
  quoteBlockSchema,
  listBlockSchema,
  codeBlockSchema,
  imageBlockSchema,
  videoBlockSchema,
  dividerBlockSchema,
  htmlBlockSchema,
  tableBlockSchema,
  embedBlockSchema,
  linkPreviewBlockSchema,
  paywallBlockSchema,
]);

// -------------------------------------
// persisted document schema
// -------------------------------------

export const postDocumentV1Schema: z.ZodType<PostDocumentV1> = z.object({
  version: z.literal(1),
  blocks: z.array(postBlockSchema),
});

export type PostDocumentV1Parsed = z.infer<typeof postDocumentV1Schema>;
