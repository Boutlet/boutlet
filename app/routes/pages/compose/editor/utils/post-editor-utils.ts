import type {
  CodeBlock,
  DividerBlock,
  HeadingBlock,
  ImageBlock,
  InlineMark,
  InlineNode,
  InlineStyle,
  LinkPreviewBlock,
  LinkPreviewStatus,
  ListBlock,
  ListItem,
  ParagraphBlock,
  PaywallBlock,
  PostBlock,
  QuoteBlock,
  TableBlock,
  VideoBlock,
} from '~/common/types/post-blocks-v1.types';

import { postDocumentV1Schema } from '../schemas/post-editor-schema';
import type { PostEditorInitialValue } from '../types/post-editor.types';

type RawBnStyles = Record<string, unknown>;

export type RawBnInlineContent =
  | string
  | {
      type: 'text';
      text: string;
      styles?: RawBnStyles;
    }
  | {
      type: 'mention';
      props?: {
        id?: string;
        handle?: string;
        displayName?: string;
      };
    }
  | {
      type: 'link';
      href?: string;
      content?: RawBnInlineContent[];
    };

type RawBnTableCell = {
  type: 'tableCell';
  content: RawBnInlineContent[];
  props: {
    colspan: number;
    rowspan: number;
    backgroundColor: string;
    textColor: string;
    textAlignment: 'left' | 'center' | 'right' | 'justify';
  };
};

type RawBnTableRow = {
  cells: RawBnTableCell[];
};

type RawBnTableContent = {
  type: 'tableContent';
  columnWidths: Array<number | null>;
  rows: RawBnTableRow[];
};

export type RawBnBlock = {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  content?: RawBnInlineContent[] | RawBnTableContent;
  children?: RawBnBlock[];
};

// -------------------------------------
// basic helpers
// -------------------------------------

function createId() {
  return crypto.randomUUID();
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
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

function inlineNodesToPlainText(nodes?: InlineNode[]) {
  return (nodes ?? [])
    .map((node) => {
      switch (node.type) {
        case 'text':
          return node.text;
        case 'mention':
          return `@${node.handle}`;
        case 'link':
          return inlineNodesToPlainText(node.children);
        case 'br':
          return '\n';
        default:
          return '';
      }
    })
    .join('');
}

function resolveFileUrl(
  initialValue: PostEditorInitialValue | null | undefined,
  fileId: string,
): string {
  const file = initialValue?.filesById?.[fileId];
  if (!file) return '';

  const renderCache = file.renderCache as any;

  return (
    renderCache?.videoVariants?.['720p']?.url ||
    renderCache?.original?.url ||
    renderCache?.imageVariants?.large?.url ||
    renderCache?.imageVariants?.medium?.url ||
    renderCache?.imageVariants?.small?.url ||
    renderCache?.derivatives?.lg?.url ||
    renderCache?.derivatives?.md?.url ||
    renderCache?.derivatives?.sm?.url ||
    renderCache?.derivatives?.xs?.url ||
    file.publicUrl ||
    ''
  );
}

type EditorBlockLike = {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  children?: EditorBlockLike[];
};

type EditorDocumentLike = {
  document: EditorBlockLike[];
};

function findBlockById(
  blocks: EditorBlockLike[],
  blockId: string,
): EditorBlockLike | undefined {
  for (const block of blocks) {
    if (block.id === blockId) return block;
    if (block.children?.length) {
      const found = findBlockById(block.children, blockId);
      if (found) return found;
    }
  }
  return undefined;
}

function buildParentMap(
  blocks: EditorBlockLike[],
  parentId: string | null = null,
  map = new Map<string, string | null>(),
): Map<string, string | null> {
  for (const block of blocks) {
    map.set(block.id, parentId);
    if (block.children?.length) {
      buildParentMap(block.children, block.id, map);
    }
  }
  return map;
}

export function findAncestorPaywallBlock(
  editor: EditorDocumentLike,
  blockId: string,
): { key: string } | null {
  const parentMap = buildParentMap(editor.document);
  let currentId: string | null = blockId;

  while (currentId) {
    const parentId = parentMap.get(currentId) ?? null;
    if (!parentId) break;

    const parent = findBlockById(editor.document, parentId);
    if (parent?.type === 'paywall') {
      const key = String(parent.props?.key ?? '');
      if (key) return { key };
    }
    currentId = parentId;
  }

  return null;
}

export function findPendingMediaBlock(
  editor: EditorDocumentLike,
  fileName: string,
): { block: EditorBlockLike; paywallKey?: string } | null {
  let result: { block: EditorBlockLike; paywallKey?: string } | null = null;

  const visit = (blocks: EditorBlockLike[]): boolean => {
    for (const block of blocks) {
      if (
        (block.type === 'image' || block.type === 'video') &&
        block.props?.name === fileName &&
        block.props?.url === ''
      ) {
        const paywallAncestor = findAncestorPaywallBlock(editor, block.id);
        result = {
          block,
          ...(block.type === 'video' && paywallAncestor?.key
            ? { paywallKey: paywallAncestor.key }
            : {}),
        };
        return true;
      }
      if (block.children?.length && visit(block.children)) {
        return true;
      }
    }
    return false;
  };

  visit(editor.document);
  return result;
}

function normalizeRawBlockProps(
  block: { props?: { textAlign?: string; width?: number } } | undefined,
) {
  return {
    backgroundColor: 'default',
    textColor: 'default',
    ...(block?.props?.textAlign && { textAlignment: block.props.textAlign }),
    ...(block?.props?.width !== undefined && { width: block.props.width }),
  };
}

function buildThumbnailJson(
  initialValue: PostEditorInitialValue | null | undefined,
  fileId?: string | null,
): string {
  if (!fileId) return '';

  const file = initialValue?.filesById?.[fileId];
  if (!file) {
    return JSON.stringify({
      fileId,
      url: '',
      width: null,
      height: null,
      blurhash: null,
      dominantColorHex: null,
    });
  }

  const renderCache = file.renderCache as any;
  const url =
    renderCache?.preview?.url ||
    renderCache?.thumbnails?.md?.url ||
    renderCache?.original?.url ||
    file.publicUrl ||
    '';

  const width =
    renderCache?.preview?.width ||
    renderCache?.thumbnails?.md?.width ||
    renderCache?.original?.width ||
    file.width ||
    null;

  const height =
    renderCache?.preview?.height ||
    renderCache?.thumbnails?.md?.height ||
    renderCache?.original?.height ||
    file.height ||
    null;

  const blurhash = renderCache?.original?.blurhash || file.blurhash || null;

  const dominantColorHex =
    renderCache?.original?.dominantColorHex || file.dominantColorHex || null;

  return JSON.stringify({
    fileId,
    url,
    width,
    height,
    blurhash,
    dominantColorHex,
  });
}

// -------------------------------------
// inline conversions
// -------------------------------------

function inlineNodeToRawInline(node: InlineNode): RawBnInlineContent[] {
  switch (node.type) {
    case 'text': {
      const styles = marksAndStyleToRawStyles(node.marks, node.style);

      return [
        {
          type: 'text',
          text: node.text,
          ...(styles && { styles }),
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
// persisted PostDocumentV1 -> raw BlockNote
// -------------------------------------

function persistedParagraphToRaw(block: ParagraphBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'paragraph',
    props: normalizeRawBlockProps(block),
    content: inlineNodesToRawInlineContent(block.content),
    children: [],
  };
}

function persistedHeadingToRaw(block: HeadingBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'heading',
    props: {
      ...normalizeRawBlockProps(block),
      level: block.level,
    },
    content: inlineNodesToRawInlineContent(block.content),
    children: [],
  };
}

function persistedQuoteToRaw(block: QuoteBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'quote',
    props: normalizeRawBlockProps(block),
    content: inlineNodesToRawInlineContent(block.content),
    children: [],
  };
}

function persistedCodeToRaw(block: CodeBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'codeBlock',
    props: {
      ...normalizeRawBlockProps(block),
      ...(block.language && { language: block.language }),
      ...(block.filename && { filename: block.filename }),
    },
    content: [{ type: 'text', text: block.code }],
    children: [],
  };
}

function persistedDividerToRaw(block: DividerBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'divider',
    props: normalizeRawBlockProps(block),
    content: [],
    children: [],
  };
}

function persistedListToRaw(block: ListBlock): RawBnBlock[] {
  return block.items.map((item) => listItemToRawListItemBlock(item, block.kind));
}

function persistedTableToRaw(block: TableBlock): RawBnBlock {
  const rows: RawBnTableRow[] = block.rows.map((row) => ({
    cells: row.cells.map((cell) => ({
      type: 'tableCell',
      content: inlineNodesToRawInlineContent(cell.content),
      props: {
        colspan: cell.props?.colspan ?? 1,
        rowspan: cell.props?.rowspan ?? 1,
        backgroundColor: cell.props?.backgroundColor ?? 'default',
        textColor: cell.props?.textColor ?? 'default',
        textAlignment: cell.props?.textAlign ?? 'left',
      },
    })),
  }));

  return {
    id: block.id,
    type: 'table',
    props: normalizeRawBlockProps(block),
    content: {
      type: 'tableContent',
      columnWidths:
        block.columnWidths ??
        rows[0]?.cells?.map(() => null) ??
        block.headers?.map(() => null) ??
        [],
      rows,
    },
    children: [],
  };
}

function persistedImageToRaw(
  block: ImageBlock,
  initialValue?: PostEditorInitialValue | null,
): RawBnBlock {
  const url = resolveFileUrl(initialValue, block.fileId);

  return {
    id: block.id,
    type: 'image',
    props: {
      ...normalizeRawBlockProps(block),
      ...(block.props?.width !== undefined && { previewWidth: block.props.width }),
      name: block.alt ?? '',
      url,
      caption: inlineNodesToPlainText(block.caption),
      showPreview: true,
    },
    children: [],
  };
}

function persistedVideoToRaw(
  block: VideoBlock,
  initialValue?: PostEditorInitialValue | null,
): RawBnBlock {
  const url = resolveFileUrl(initialValue, block.fileId);

  return {
    id: block.id,
    type: 'video',
    props: {
      ...normalizeRawBlockProps(block),
      ...(block.props?.width !== undefined && { previewWidth: block.props.width }),
      url,
      caption: inlineNodesToPlainText(block.caption),
      autoplay: block.autoplay ?? false,
      loop: block.loop ?? false,
      muted: block.muted ?? false,
      controls: block.controls ?? true,
      showPreview: true,
    },
    children: [],
  };
}

function mapLookupLinkPreviewStatus(status: string): LinkPreviewStatus {
  switch (status) {
    case 'PENDING':
      return 'pending';
    case 'FAILED':
      return 'failed';
    case 'BLOCKED':
      return 'blocked';
    case 'SUCCESS':
    default:
      return 'success';
  }
}

function persistedLinkPreviewToRaw(
  block: LinkPreviewBlock,
  initialValue?: PostEditorInitialValue | null,
): RawBnBlock {
  const lookup = block.linkPreviewId
    ? initialValue?.linkPreviewsById?.[block.linkPreviewId]
    : undefined;
  const url = block.url || lookup?.url || '';
  const normalizedUrl = lookup?.normalizedUrl || url;

  return {
    id: block.id,
    type: 'linkPreview',
    props: {
      ...normalizeRawBlockProps(block),
      url,
      linkPreviewId: block.linkPreviewId ?? lookup?.id ?? '',
      normalizedUrl,
      title: block.title ?? lookup?.title ?? '',
      description: block.description ?? lookup?.description ?? '',
      siteName: block.siteName ?? lookup?.siteName ?? '',
      faviconUrl: block.faviconUrl ?? lookup?.favicon ?? '',
      imageJson: block.image
        ? JSON.stringify(block.image)
        : lookup?.image
          ? JSON.stringify({ url: lookup.image })
          : '',
      status:
        block.status ?? (lookup ? mapLookupLinkPreviewStatus(lookup.status) : 'success'),
      fetchedAt: block.fetchedAt ?? lookup?.fetchedAt ?? '',
    },
    children: [],
  };
}

function persistedPaywallToRaw(
  block: PaywallBlock,
  initialValue?: PostEditorInitialValue | null,
): RawBnBlock {
  const hydrated = initialValue?.paywallsByKey?.[block.key];

  const children = hydrated?.structure?.blocks?.flatMap((childBlock) =>
    persistedBlockToRaw(childBlock, initialValue),
  ) ?? [
    {
      id: createId(),
      type: 'paragraph',
      props: {
        backgroundColor: 'default',
        textColor: 'default',
        textAlignment: 'left',
      },
      content: [],
      children: [],
    },
  ];

  const optionsJson = JSON.stringify(
    (hydrated?.options ?? []).map((option) => ({
      id: option.id,
      optionLabel: option.label ?? '',
      network: option.network,
      token: option.tokenSymbol,
      price: option.priceDisplay,
      payTo: option.payTo,
      settlementMethod: option.settlementMethod ?? 'x402',
      isDefault: option.isDefault ? 'true' : 'false',
    })),
  );

  return {
    id: block.id,
    type: 'paywall',
    props: {
      backgroundColor: 'default',
      textColor: 'default',
      ...(block.props?.textAlign && { textAlignment: block.props.textAlign }),
      ...(block.props?.width !== undefined && { width: block.props.width }),
      key: block.key,
      title: hydrated?.title ?? '',
      description: hydrated?.description ?? '',
      optionsJson,
      thumbnailJson: buildThumbnailJson(initialValue, hydrated?.thumbnailFileId ?? null),
    },
    children,
  };
}

function persistedFallbackToRaw(block: PostBlock): RawBnBlock {
  return {
    id: block.id,
    type: 'paragraph',
    props: {
      backgroundColor: 'default',
      textColor: 'default',
      textAlignment: 'left',
    },
    content: [
      {
        type: 'text',
        text: `[Unsupported block: ${block.type}]`,
      },
    ],
    children: [],
  };
}

function persistedBlockToRaw(
  block: PostBlock,
  initialValue?: PostEditorInitialValue | null,
): RawBnBlock[] {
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
    case 'table':
      return [persistedTableToRaw(block)];
    case 'image':
      return [persistedImageToRaw(block, initialValue)];
    case 'video':
      return [persistedVideoToRaw(block, initialValue)];
    case 'linkPreview':
      return [persistedLinkPreviewToRaw(block, initialValue)];
    case 'paywall':
      return [persistedPaywallToRaw(block, initialValue)];
    default:
      return [persistedFallbackToRaw(block)];
  }
}

export function postDocumentToBlockNote(
  initialValue?: PostEditorInitialValue | null,
): RawBnBlock[] {
  const parsed = postDocumentV1Schema.safeParse(initialValue?.structure);

  if (!parsed.success || parsed.data.blocks.length === 0) {
    return [
      {
        id: createId(),
        type: 'paragraph',
        props: {
          backgroundColor: 'default',
          textColor: 'default',
          textAlignment: 'left',
        },
        content: [],
        children: [],
      },
    ];
  }

  return parsed.data.blocks.flatMap((block) => persistedBlockToRaw(block, initialValue));
}

export function getInitialEditorBlocks(initialValue?: PostEditorInitialValue | null) {
  return postDocumentToBlockNote(initialValue);
}
