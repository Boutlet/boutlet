import type { PartialInlineContent, StyledText } from '@boutlet/blocknote-core';

import type {
  InlineNode,
  ListBlock,
  ListItem,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import type {
  DraftBundleFile,
  DraftBundleLinkPreview,
  DraftBundlePaywall,
} from '~/lib/api/posts/types/post.types';
import { isRecord } from '~/lib/posts/home-posts.dto';

import type {
  PartialPostEditorBlock,
  PostEditorSchema,
} from '../schema/post-editor-schema';

type EditorInline = PartialInlineContent<
  PostEditorSchema['inlineContentSchema'],
  PostEditorSchema['styleSchema']
>;
type EditorText = StyledText<PostEditorSchema['styleSchema']>;

export type PostEditorInitialValue = {
  legacyTitle?: string | null;
  structure?: PostDocumentV1 | null;
  filesById?: Record<string, DraftBundleFile>;
  linkPreviewsById?: Record<string, DraftBundleLinkPreview>;
  paywallsByKey?: Record<string, DraftBundlePaywall>;
};

export class EditorHydrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EditorHydrationError';
  }
}

function textNode(node: Extract<InlineNode, { type: 'text' }>): EditorText {
  return { type: 'text', text: node.text, styles: { ...node.marks, ...node.style } };
}
function linkText(nodes: InlineNode[]): EditorText[] {
  return nodes.flatMap((node) => {
    if (node.type === 'text') return [textNode(node)];
    if (node.type === 'br') return [{ type: 'text', text: '\n', styles: {} }];
    throw new EditorHydrationError(
      '링크 안의 멘션이나 중첩 링크가 포함된 글은 아직 편집할 수 없어요. 원문은 유지됩니다.',
    );
  });
}
export function toEditorInline(nodes: InlineNode[] = []): EditorInline {
  return nodes.map((node) => {
    switch (node.type) {
      case 'text':
        return textNode(node);
      case 'br':
        return { type: 'text', text: '\n', styles: {} };
      case 'mention':
        return {
          type: 'mention',
          props: {
            id: node.userId ?? '',
            handle: node.handle,
            displayName: node.label ?? '',
          },
        };
      case 'link':
        return { type: 'link', href: node.href, content: linkText(node.children) };
      default:
        throw new EditorHydrationError(
          '지원하지 않는 인라인 콘텐츠가 있어요. 원문은 유지됩니다.',
        );
    }
  });
}
function plainText(nodes: InlineNode[] = []): string {
  return nodes
    .map((node) =>
      node.type === 'text'
        ? node.text
        : node.type === 'mention'
          ? `@${node.handle}`
          : node.type === 'link'
            ? plainText(node.children)
            : '\n',
    )
    .join('');
}
function valueAtPath(value: unknown, path: string[]): unknown {
  for (const part of path) {
    if (!isRecord(value)) return undefined;
    value = value[part];
  }
  return value;
}
export function resolveEditorFileUrl(file: DraftBundleFile | undefined): string {
  if (!file) return '';
  const paths = [
    ['original', 'url'],
    ['videoVariants', '720p', 'url'],
    ['imageVariants', 'large', 'url'],
    ['imageVariants', 'medium', 'url'],
    ['imageVariants', 'small', 'url'],
    ['derivatives', 'lg', 'url'],
    ['derivatives', 'md', 'url'],
    ['derivatives', 'sm', 'url'],
  ];
  for (const path of paths) {
    const value = valueAtPath(file.renderCache, path);
    if (typeof value === 'string' && value) return value;
  }
  return file.publicUrl ?? '';
}
function thumbnailJson(fileId: string | null, initial: PostEditorInitialValue): string {
  if (!fileId) return '';
  const file = initial.filesById?.[fileId];
  return JSON.stringify({
    fileId,
    url: resolveEditorFileUrl(file),
    width: file?.width ?? null,
    height: file?.height ?? null,
    blurhash: file?.blurhash ?? null,
    dominantColorHex: file?.dominantColorHex ?? null,
  });
}
function propsFor(block: PostBlock) {
  return { textAlignment: block.props?.textAlign ?? 'left' };
}
type HydratedBlock = {
  id?: string;
  type: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: HydratedBlock[];
};

function uniquifyBlockIds(
  blocks: HydratedBlock[],
  seen = new Set<string>(),
): HydratedBlock[] {
  return blocks.map((block) => {
    let { id } = block;
    if (id) {
      if (seen.has(id)) id = crypto.randomUUID();
      seen.add(id);
    }
    const children = block.children
      ? uniquifyBlockIds(block.children, seen)
      : block.children;
    if (id === block.id && children === block.children) return block;
    return {
      ...block,
      ...(id !== undefined ? { id } : {}),
      ...(children !== undefined ? { children } : {}),
    };
  });
}

function listItem(item: ListItem, kind: ListBlock['kind']): HydratedBlock {
  const content = toEditorInline(item.content);
  const children = (item.children ?? []).map((child) => listItem(child, kind));
  if (kind === 'check')
    return {
      id: item.id,
      type: 'checkListItem',
      props: { checked: !!item.checked },
      content,
      children,
    };
  if (kind === 'ordered')
    return { id: item.id, type: 'numberedListItem', content, children };
  return { id: item.id, type: 'bulletListItem', content, children };
}
function unsupportedDetail(detail: string): never {
  throw new EditorHydrationError(
    `${detail}이 포함된 글은 아직 편집할 수 없어요. 원문은 유지됩니다.`,
  );
}
function convertBlock(
  block: PostBlock,
  initial: PostEditorInitialValue,
): HydratedBlock[] {
  const id = block.id;
  switch (block.type) {
    case 'paragraph':
      return [
        {
          id,
          type: 'paragraph',
          props: propsFor(block),
          content: toEditorInline(block.content),
        },
      ];
    case 'heading':
      if (block.anchorId) unsupportedDetail('사용자 지정 제목 앵커');
      return [
        {
          id,
          type: 'heading',
          props: { ...propsFor(block), level: block.level },
          content: toEditorInline(block.content),
        },
      ];
    case 'quote':
      if (block.cite) unsupportedDetail('출처가 지정된 인용문');
      if (block.props?.textAlign && block.props.textAlign !== 'left')
        unsupportedDetail('정렬을 변경한 인용문');
      return [
        {
          id,
          type: 'quote',
          content: toEditorInline(block.content),
        },
      ];
    case 'code':
      if (block.filename) unsupportedDetail('파일명이 지정된 코드 블록');
      return [
        {
          id,
          type: 'codeBlock',
          props: { language: block.language || 'text' },
          content: [{ type: 'text', text: block.code, styles: {} }],
        },
      ];
    case 'divider':
      return [{ id, type: 'divider' }];
    case 'list':
      if (block.start && block.start !== 1) unsupportedDetail('시작 번호를 변경한 목록');
      return block.items.map((item) => listItem(item, block.kind));
    case 'table':
      if (block.headers?.length || block.caption?.length)
        unsupportedDetail('머리글 또는 캡션이 지정된 표');
      return [
        {
          id,
          type: 'table',
          props: propsFor(block),
          content: {
            type: 'tableContent',
            columnWidths: block.columnWidths?.map((width) => width ?? undefined),
            rows: block.rows.map((row) => ({
              cells: row.cells.map((cell) => ({
                type: 'tableCell',
                content: toEditorInline(cell.content),
                props: {
                  colspan: cell.props?.colspan ?? 1,
                  rowspan: cell.props?.rowspan ?? 1,
                  backgroundColor: cell.props?.backgroundColor ?? 'default',
                  textColor: cell.props?.textColor ?? 'default',
                  textAlignment: cell.props?.textAlign ?? 'left',
                },
              })),
            })),
          },
        },
      ];
    case 'image':
    case 'video': {
      const file = initial.filesById?.[block.fileId];
      const url = resolveEditorFileUrl(file);
      if (!url)
        throw new EditorHydrationError(
          '첨부 파일을 불러오지 못했어요. 원문을 유지하기 위해 편집을 중단했어요. 다시 열어주세요.',
        );
      const props = {
        ...propsFor(block),
        url,
        caption: plainText(block.caption),
        ...(block.props?.width ? { previewWidth: block.props.width } : {}),
        showPreview: block.type === 'image' || block.showPreview !== false,
      };
      return block.type === 'image'
        ? [
            {
              id,
              type: 'image',
              props: {
                ...props,
                name: block.alt ?? '',
                textAlignment:
                  block.align === 'stretch'
                    ? props.textAlignment
                    : (block.align ?? props.textAlignment),
              },
            },
          ]
        : [{ id, type: 'video', props }];
    }
    case 'linkPreview': {
      const lookup = block.linkPreviewId
        ? initial.linkPreviewsById?.[block.linkPreviewId]
        : undefined;
      const status =
        block.status ??
        (lookup?.status === 'FAILED'
          ? 'failed'
          : lookup?.status === 'BLOCKED'
            ? 'blocked'
            : 'success');
      return [
        {
          id,
          type: 'linkPreview',
          props: {
            ...propsFor(block),
            url: block.url || lookup?.url || '',
            linkPreviewId: block.linkPreviewId ?? lookup?.id ?? '',
            normalizedUrl: lookup?.normalizedUrl ?? block.url,
            title: block.title ?? lookup?.title ?? '',
            description: block.description ?? lookup?.description ?? '',
            siteName: block.siteName ?? lookup?.siteName ?? '',
            faviconUrl: block.faviconUrl ?? lookup?.favicon ?? '',
            imageJson: block.image
              ? JSON.stringify(block.image)
              : lookup?.image
                ? JSON.stringify({ url: lookup.image })
                : '',
            status,
            fetchedAt: block.fetchedAt ?? lookup?.fetchedAt ?? '',
          },
        },
      ];
    }
    case 'paywall': {
      const paywall = initial.paywallsByKey?.[block.key];
      if (!paywall?.structure)
        throw new EditorHydrationError(
          '유료 콘텐츠 원문을 불러오지 못했어요. 내용을 보존하기 위해 편집을 중단했어요.',
        );
      return [
        {
          id,
          type: 'paywall',
          props: {
            ...propsFor(block),
            key: block.key,
            title: paywall.title ?? '',
            description: paywall.description ?? '',
            thumbnailJson: thumbnailJson(paywall.thumbnailFileId, initial),
            optionsJson: JSON.stringify(
              paywall.options.map((option) => ({
                id: option.id,
                optionLabel: option.label ?? '',
                network: option.network,
                token: option.tokenSymbol,
                price: option.priceDisplay,
                payTo: option.payTo,
                settlementMethod: option.settlementMethod ?? 'x402',
                isDefault: option.isDefault ? 'true' : 'false',
              })),
            ),
          },
          children: paywall.structure.blocks.flatMap((child) =>
            convertBlock(child, initial),
          ),
        },
      ];
    }
    case 'html':
      return unsupportedDetail('HTML 블록');
    case 'embed':
      return unsupportedDetail('임베드 블록');
    default:
      return unsupportedDetail('지원하지 않는 블록');
  }
}

export function getInitialEditorBlocks(
  initial: PostEditorInitialValue = {},
): PartialPostEditorBlock[] {
  if (
    initial.structure &&
    (initial.structure.version !== 1 || !Array.isArray(initial.structure.blocks))
  )
    throw new EditorHydrationError('지원하지 않는 문서 형식이에요. 원문은 유지됩니다.');
  const source = initial.structure?.blocks ?? [];
  const blocks = source.flatMap((block) => convertBlock(block, initial));
  // Preserve a title authored in the removed standalone field as document content.
  const legacyTitle = initial.legacyTitle?.trim();
  const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
  if (
    legacyTitle &&
    !source.some(
      (block) =>
        block.type === 'heading' &&
        normalize(plainText(block.content)) === normalize(legacyTitle),
    )
  ) {
    blocks.unshift({
      type: 'heading',
      props: { level: 1 },
      content: [{ type: 'text', text: legacyTitle, styles: {} }],
    });
  }
  const unique = uniquifyBlockIds(blocks);
  // BlockNote's optional-number Props conditional type becomes boolean under this
  // app's strictNullChecks:false. Keep the interop assertion at this boundary;
  // headless editor round-trip tests verify the actual runtime schema (e.g. widths).
  return (unique.length
    ? unique
    : [{ type: 'paragraph', content: [] }]) as unknown as PartialPostEditorBlock[];
}
