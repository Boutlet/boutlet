import type {
  BlockBase,
  CodeBlock,
  DividerBlock,
  HeadingBlock,
  InlineMark,
  InlineNode,
  InlineStyle,
  ListBlock,
  ListItem,
  ParagraphBlock,
  PostBlock,
  PostDocumentV1,
  QuoteBlock,
} from '~/common/types/post-blocks-v1.types';

import {
  postDocumentV1Schema,
  postEditorSaveInputSchema,
} from '../schemas/post-editor-schema';
import type {
  PostEditorInitialValue,
  PostEditorMentionInput,
  PostEditorSaveInput,
} from '../types/post-editor.types';

/**
 * BlockNote raw block/inline 구조를 최소한으로 다루기 위한 내부 타입
 * - 에디터 내부 변환용
 * - Prisma 저장 구조 타입(PostDocumentV1)와는 별개
 */
type RawBnStyles = Record<string, unknown>;

type RawBnTextInline = {
  type: 'text';
  text: string;
  styles?: RawBnStyles;
};

type RawBnMentionInline = {
  type: 'mention';
  props?: {
    id?: string;
    handle?: string;
    displayName?: string;
  };
};

type RawBnLinkInline = {
  type: 'link';
  href?: string;
  content?: RawBnInlineContent[];
};

type RawBnInlineContent =
  | string
  | RawBnTextInline
  | RawBnMentionInline
  | RawBnLinkInline
  | {
      type?: string;
      text?: string;
      href?: string;
      content?: RawBnInlineContent[];
      props?: Record<string, unknown>;
      styles?: RawBnStyles;
      [key: string]: unknown;
    };

type RawBnBlock = {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  content?: RawBnInlineContent[];
  children?: RawBnBlock[];
};

// -------------------------------------
// basic helpers
// -------------------------------------

function createId() {
  return crypto.randomUUID();
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asArray<T = unknown>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function asString(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function asOptionalString(value: unknown) {
  return typeof value === 'string' ? value : undefined;
}

function asBoolean(value: unknown, fallback = false) {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumber(value: unknown, fallback?: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asTextAlign(
  value: unknown,
): BlockBase['props'] extends { textAlign?: infer T } ? T : never {
  if (
    value === 'left' ||
    value === 'center' ||
    value === 'right' ||
    value === 'justify'
  ) {
    return value as any;
  }
  return undefined as any;
}

function getBlockBaseProps(
  rawProps?: Record<string, unknown>,
): BlockBase['props'] | undefined {
  const textAlign = asTextAlign(rawProps?.textAlignment ?? rawProps?.textAlign);
  const width = asNumber(rawProps?.width);

  if (textAlign === undefined && width === undefined) {
    return undefined;
  }

  return {
    ...(textAlign !== undefined && { textAlign }),
    ...(width !== undefined && { width }),
  };
}

// -------------------------------------
// inline conversions
// -------------------------------------

function rawStylesToMarksAndStyle(styles?: RawBnStyles): {
  marks?: InlineMark;
  style?: InlineStyle;
} {
  if (!styles || !isObject(styles)) return {};

  const marks: InlineMark = {};
  const style: InlineStyle = {};

  if (styles.bold === true) marks.bold = true;
  if (styles.italic === true) marks.italic = true;
  if (styles.underline === true) marks.underline = true;
  if (styles.strike === true) marks.strike = true;
  if (styles.code === true) marks.code = true;

  if (typeof styles.textColor === 'string') style.textColor = styles.textColor;
  if (typeof styles.backgroundColor === 'string') {
    style.backgroundColor = styles.backgroundColor;
  }

  return {
    marks: Object.keys(marks).length > 0 ? marks : undefined,
    style: Object.keys(style).length > 0 ? style : undefined,
  };
}

function marksAndStyleToRawStyles(
  marks?: InlineMark,
  style?: InlineStyle,
): RawBnStyles | undefined {
  const result: RawBnStyles = {};

  if (marks?.bold) result.bold = true;
  if (marks?.italic) result.italic = true;
  if (marks?.underline) result.underline = true;
  if (marks?.strike) result.strike = true;
  if (marks?.code) result.code = true;

  if (style?.textColor) result.textColor = style.textColor;
  if (style?.backgroundColor) result.backgroundColor = style.backgroundColor;

  return Object.keys(result).length > 0 ? result : undefined;
}

function rawInlineToInlineNode(raw: RawBnInlineContent): InlineNode[] {
  if (typeof raw === 'string') {
    return raw ? [{ type: 'text', text: raw }] : [];
  }

  if (!isObject(raw)) return [];

  if (raw.type === 'text') {
    const { marks, style } = rawStylesToMarksAndStyle(
      raw.styles as RawBnStyles | undefined,
    );

    return [
      {
        type: 'text',
        text: asString(raw.text),
        ...(marks && { marks }),
        ...(style && { style }),
      },
    ];
  }

  if (raw.type === 'mention') {
    const props = isObject(raw.props) ? raw.props : undefined;
    const handle = asOptionalString(props?.handle);
    if (!handle) return [];

    return [
      {
        type: 'mention',
        userId: asOptionalString(props?.id),
        handle,
        label: asOptionalString(props?.displayName),
      },
    ];
  }

  if (raw.type === 'link') {
    const href = asOptionalString(raw.href);
    if (!href) {
      return [];
    }

    const childContent = asArray<RawBnInlineContent>(raw.content).flatMap(
      rawInlineToInlineNode,
    );

    return [
      {
        type: 'link',
        href,
        children: childContent,
      },
    ];
  }

  return [];
}

function rawInlineArrayToInlineNodes(rawContent?: RawBnInlineContent[]): InlineNode[] {
  return asArray<RawBnInlineContent>(rawContent).flatMap(rawInlineToInlineNode);
}

function inlineNodeToRawInline(node: InlineNode): RawBnInlineContent[] {
  switch (node.type) {
    case 'text': {
      return [
        {
          type: 'text',
          text: node.text,
          ...(marksAndStyleToRawStyles(node.marks, node.style) && {
            styles: marksAndStyleToRawStyles(node.marks, node.style),
          }),
        },
      ];
    }

    case 'mention': {
      return [
        {
          type: 'mention',
          props: {
            ...(node.userId && { id: node.userId }),
            handle: node.handle,
            ...(node.label && { displayName: node.label }),
          },
        },
      ];
    }

    case 'link': {
      return [
        {
          type: 'link',
          href: node.href,
          content: node.children.flatMap(inlineNodeToRawInline),
        },
      ];
    }

    case 'br': {
      return ['\n'];
    }

    default:
      return [];
  }
}

function inlineNodesToRawInlineContent(nodes?: InlineNode[]): RawBnInlineContent[] {
  return asArray<InlineNode>(nodes).flatMap(inlineNodeToRawInline);
}

// -------------------------------------
// list conversions
// -------------------------------------

function getListKindFromRawType(rawType: string): ListBlock['kind'] | null {
  if (rawType === 'bulletListItem') return 'bullet';
  if (rawType === 'numberedListItem') return 'ordered';
  if (rawType === 'checkListItem') return 'check';
  return null;
}

function getRawTypeFromListKind(kind: ListBlock['kind']) {
  switch (kind) {
    case 'bullet':
      return 'bulletListItem';
    case 'ordered':
      return 'numberedListItem';
    case 'check':
      return 'checkListItem';
  }
}

function rawListItemBlockToListItem(block: RawBnBlock): ListItem {
  const kind = getListKindFromRawType(block.type);
  const children = asArray<RawBnBlock>(block.children)
    .filter((child) => getListKindFromRawType(child.type) === kind)
    .map(rawListItemBlockToListItem);

  return {
    id: block.id || createId(),
    content: rawInlineArrayToInlineNodes(block.content),
    ...(kind === 'check' && { checked: asBoolean(block.props?.checked) }),
    ...(children.length > 0 && { children }),
  };
}

function listItemToRawListItemBlock(item: ListItem, kind: ListBlock['kind']): RawBnBlock {
  return {
    id: item.id || createId(),
    type: getRawTypeFromListKind(kind),
    props: {
      ...(kind === 'check' && { checked: !!item.checked }),
    },
    content: inlineNodesToRawInlineContent(item.content),
    children: (item.children ?? []).map((child) =>
      listItemToRawListItemBlock(child, kind),
    ),
  };
}

// -------------------------------------
// block conversions: raw BlockNote -> persisted PostDocumentV1
// -------------------------------------

function rawParagraphToBlock(block: RawBnBlock): ParagraphBlock {
  return {
    id: block.id || createId(),
    type: 'paragraph',
    props: getBlockBaseProps(block.props),
    content: rawInlineArrayToInlineNodes(block.content),
  };
}

function rawHeadingToBlock(block: RawBnBlock): HeadingBlock {
  const level = asNumber(block.props?.level, 1);
  const normalizedLevel =
    level === 1 || level === 2 || level === 3 || level === 4 || level === 5 || level === 6
      ? level
      : 1;

  return {
    id: block.id || createId(),
    type: 'heading',
    props: getBlockBaseProps(block.props),
    level: normalizedLevel,
    content: rawInlineArrayToInlineNodes(block.content),
  };
}

function rawQuoteToBlock(block: RawBnBlock): QuoteBlock {
  return {
    id: block.id || createId(),
    type: 'quote',
    props: getBlockBaseProps(block.props),
    content: rawInlineArrayToInlineNodes(block.content),
  };
}

function rawCodeBlockToBlock(block: RawBnBlock): CodeBlock {
  const contentText = rawInlineArrayToInlineNodes(block.content)
    .map((node) => {
      if (node.type === 'text') return node.text;
      if (node.type === 'mention') return `@${node.handle}`;
      return '';
    })
    .join('');

  return {
    id: block.id || createId(),
    type: 'code',
    props: getBlockBaseProps(block.props),
    language: asOptionalString(block.props?.language),
    code: contentText,
    filename: asOptionalString(block.props?.filename),
  };
}

function rawDividerToBlock(block: RawBnBlock): DividerBlock {
  return {
    id: block.id || createId(),
    type: 'divider',
    props: getBlockBaseProps(block.props),
  };
}

function rawListSequenceToBlock(
  blocks: RawBnBlock[],
  startIndex: number,
): {
  block: ListBlock;
  nextIndex: number;
} {
  const first = blocks[startIndex];
  const kind = getListKindFromRawType(first.type) ?? 'bullet';
  const items: ListItem[] = [];

  let index = startIndex;
  while (index < blocks.length) {
    const current = blocks[index];
    if (getListKindFromRawType(current.type) !== kind) break;
    items.push(rawListItemBlockToListItem(current));
    index += 1;
  }

  return {
    block: {
      id: createId(),
      type: 'list',
      kind,
      items,
    },
    nextIndex: index,
  };
}

function rawFallbackToParagraph(block: RawBnBlock): ParagraphBlock {
  const label = `[Unsupported block: ${block.type}]`;
  return {
    id: block.id || createId(),
    type: 'paragraph',
    content: [{ type: 'text', text: label }],
  };
}

function rawBlockToPersistedBlock(block: RawBnBlock): PostBlock {
  switch (block.type) {
    case 'paragraph':
      return rawParagraphToBlock(block);
    case 'heading':
      return rawHeadingToBlock(block);
    case 'quote':
      return rawQuoteToBlock(block);
    case 'codeBlock':
      return rawCodeBlockToBlock(block);
    case 'divider':
      return rawDividerToBlock(block);
    default:
      return rawFallbackToParagraph(block);
  }
}

export function blockNoteToPostDocument(rawBlocks: RawBnBlock[]): PostDocumentV1 {
  const blocks: PostBlock[] = [];

  let index = 0;
  while (index < rawBlocks.length) {
    const raw = rawBlocks[index];
    const listKind = getListKindFromRawType(raw.type);

    if (listKind) {
      const { block, nextIndex } = rawListSequenceToBlock(rawBlocks, index);
      blocks.push(block);
      index = nextIndex;
      continue;
    }

    blocks.push(rawBlockToPersistedBlock(raw));
    index += 1;
  }

  return postDocumentV1Schema.parse({
    version: 1,
    blocks,
  });
}

// -------------------------------------
// persisted PostDocumentV1 -> raw BlockNote
// -------------------------------------

function persistedParagraphToRaw(block: ParagraphBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'paragraph',
    props: {
      ...(block.props?.textAlign && { textAlignment: block.props.textAlign }),
      ...(block.props?.width !== undefined && { width: block.props.width }),
    },
    content: inlineNodesToRawInlineContent(block.content),
    children: [],
  };
}

function persistedHeadingToRaw(block: HeadingBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'heading',
    props: {
      level: block.level,
      ...(block.props?.textAlign && { textAlignment: block.props.textAlign }),
      ...(block.props?.width !== undefined && { width: block.props.width }),
    },
    content: inlineNodesToRawInlineContent(block.content),
    children: [],
  };
}

function persistedQuoteToRaw(block: QuoteBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'quote',
    props: {
      ...(block.props?.textAlign && { textAlignment: block.props.textAlign }),
      ...(block.props?.width !== undefined && { width: block.props.width }),
    },
    content: inlineNodesToRawInlineContent(block.content),
    children: [],
  };
}

function persistedCodeToRaw(block: CodeBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'codeBlock',
    props: {
      ...(block.language && { language: block.language }),
      ...(block.filename && { filename: block.filename }),
      ...(block.props?.textAlign && { textAlignment: block.props.textAlign }),
      ...(block.props?.width !== undefined && { width: block.props.width }),
    },
    content: [{ type: 'text', text: block.code }],
    children: [],
  };
}

function persistedDividerToRaw(block: DividerBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'divider',
    props: {
      ...(block.props?.textAlign && { textAlignment: block.props.textAlign }),
      ...(block.props?.width !== undefined && { width: block.props.width }),
    },
    content: [],
    children: [],
  };
}

function persistedListToRaw(block: ListBlock): RawBnBlock[] {
  return block.items.map((item) => listItemToRawListItemBlock(item, block.kind));
}

function persistedFallbackToRaw(block: PostBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'paragraph',
    props: {},
    content: [
      {
        type: 'text',
        text: `[Unsupported block: ${block.type}]`,
      },
    ],
    children: [],
  };
}

function persistedBlockToRaw(block: PostBlock): RawBnBlock[] {
  switch (block.type) {
    case 'paragraph':
      return [persistedParagraphToRaw(block)];
    case 'heading':
      return [persistedHeadingToRaw(block)];
    case 'quote':
      return [persistedQuoteToRaw(block)];
    case 'code':
      return [persistedCodeToRaw(block)];
    case 'divider':
      return [persistedDividerToRaw(block)];
    case 'list':
      return persistedListToRaw(block);
    default:
      return [persistedFallbackToRaw(block)];
  }
}

export function postDocumentToBlockNote(document?: PostDocumentV1 | null): RawBnBlock[] {
  const parsed = postDocumentV1Schema.safeParse(document);

  if (!parsed.success || parsed.data.blocks.length === 0) {
    return [
      {
        id: createId(),
        type: 'paragraph',
        props: {},
        content: [{ type: 'text', text: '' }],
        children: [],
      },
    ];
  }

  return parsed.data.blocks.flatMap(persistedBlockToRaw);
}

// -------------------------------------
// mention / plain text extraction from persisted document
// -------------------------------------

function walkPersistedInlineNodes(
  nodes: InlineNode[] | undefined,
  visitor: (node: InlineNode) => void,
) {
  for (const node of nodes ?? []) {
    visitor(node);

    if (node.type === 'link') {
      walkPersistedInlineNodes(node.children, visitor);
    }
  }
}

function walkPersistedListItems(
  items: ListItem[] | undefined,
  visitor: (item: ListItem) => void,
) {
  for (const item of items ?? []) {
    visitor(item);
    walkPersistedListItems(item.children, visitor);
  }
}

export function extractMentionsFromPostDocument(
  document: PostDocumentV1,
): PostEditorMentionInput[] {
  const mentions: PostEditorMentionInput[] = [];

  for (const block of document.blocks) {
    switch (block.type) {
      case 'paragraph':
      case 'heading':
      case 'quote': {
        walkPersistedInlineNodes(block.content, (node) => {
          if (node.type === 'mention') {
            mentions.push({
              handle: node.handle,
              blockId: block.id,
              source: 'CONTENT',
            });
          }
        });
        break;
      }

      case 'list': {
        walkPersistedListItems(block.items, (item) => {
          walkPersistedInlineNodes(item.content, (node) => {
            if (node.type === 'mention') {
              mentions.push({
                handle: node.handle,
                blockId: block.id,
                source: 'CONTENT',
              });
            }
          });
        });
        break;
      }

      case 'table': {
        walkPersistedInlineNodes(block.caption, (node) => {
          if (node.type === 'mention') {
            mentions.push({
              handle: node.handle,
              blockId: block.id,
              source: 'CONTENT',
            });
          }
        });
        break;
      }

      case 'image':
      case 'video':
      case 'paywall': {
        walkPersistedInlineNodes(
          (block as any).caption ?? (block as any).preview,
          (node) => {
            if (node.type === 'mention') {
              mentions.push({
                handle: node.handle,
                blockId: block.id,
                source: 'CONTENT',
              });
            }
          },
        );
        break;
      }

      default:
        break;
    }
  }

  return mentions;
}

function inlineNodesToPlainText(nodes?: InlineNode[]) {
  const parts: string[] = [];

  walkPersistedInlineNodes(nodes, (node) => {
    switch (node.type) {
      case 'text':
        parts.push(node.text);
        break;
      case 'mention':
        parts.push(`@${node.handle}`);
        break;
      case 'br':
        parts.push('\n');
        break;
      default:
        break;
    }
  });

  return parts.join('');
}

function listItemsToPlainText(items?: ListItem[]) {
  const parts: string[] = [];

  walkPersistedListItems(items, (item) => {
    parts.push(inlineNodesToPlainText(item.content));
    parts.push('\n');
  });

  return parts.join('');
}

export function extractPlainTextFromPostDocument(document: PostDocumentV1) {
  const parts: string[] = [];

  for (const block of document.blocks) {
    switch (block.type) {
      case 'paragraph':
      case 'heading':
      case 'quote':
        parts.push(inlineNodesToPlainText(block.content));
        break;

      case 'code':
        parts.push(block.code);
        break;

      case 'list':
        parts.push(listItemsToPlainText(block.items));
        break;

      case 'table':
        if (block.headers?.length) {
          parts.push(block.headers.join(' '));
          parts.push('\n');
        }
        for (const row of block.rows) {
          parts.push(row.join(' '));
          parts.push('\n');
        }
        if (block.caption?.length) {
          parts.push(inlineNodesToPlainText(block.caption));
        }
        break;

      case 'html':
        parts.push(block.html);
        break;

      case 'embed':
        if (block.title) parts.push(block.title);
        if (block.url) parts.push(block.url);
        break;

      case 'image':
        if (block.alt) parts.push(block.alt);
        if (block.caption?.length) parts.push(inlineNodesToPlainText(block.caption));
        break;

      case 'video':
        if (block.caption?.length) parts.push(inlineNodesToPlainText(block.caption));
        break;

      case 'paywall':
        if (block.preview?.length) parts.push(inlineNodesToPlainText(block.preview));
        break;

      case 'divider':
        break;

      default:
        break;
    }

    parts.push('\n');
  }

  return parts
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// -------------------------------------
// preview / markdown / save input
// -------------------------------------

export function makePreviewText(contentText: string, maxLength = 220) {
  if (contentText.length <= maxLength) return contentText;
  return `${contentText.slice(0, maxLength).trim()}…`;
}

export async function blocksToMarkdown(editor: any): Promise<string> {
  try {
    if (typeof editor.blocksToMarkdownLossy === 'function') {
      return await editor.blocksToMarkdownLossy(editor.document);
    }

    if (typeof editor.documentToMarkdown === 'function') {
      return await editor.documentToMarkdown();
    }
  } catch (error) {
    console.error('Failed to convert BlockNote document to markdown:', error);
  }

  return '';
}

export async function buildPostEditorSaveInput(params: {
  editor: any;
  postId?: string | null;
  title?: string | null;
}): Promise<PostEditorSaveInput> {
  const rawBlocks = asArray<RawBnBlock>(params.editor?.document);
  const structure = blockNoteToPostDocument(rawBlocks);
  const markdown = await blocksToMarkdown(params.editor);
  const contentText = extractPlainTextFromPostDocument(structure);
  const previewText = makePreviewText(contentText);
  const mentions = extractMentionsFromPostDocument(structure);

  return postEditorSaveInputSchema.parse({
    postId: params.postId ?? undefined,
    title: params.title ?? null,
    structure,
    markdown,
    previewText,
    contentText,
    mentions,
  });
}

export function getInitialEditorBlocks(initialValue?: PostEditorInitialValue | null) {
  return postDocumentToBlockNote(initialValue?.structure ?? null);
}
