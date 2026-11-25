import type { PartialInlineContent, StyledText } from '@boutlet/blocknote-core';

import type {
  InlineNode,
  ListBlock,
  ListItem,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import { normalizeCryptoTickerIdentity } from '~/common/utils/crypto-ticker';
import { buildInstagramPostUrl } from '~/common/utils/instagram-post-url';
import { buildThreadsPostUrl } from '~/common/utils/threads-post-url';
import { buildXPostUrl } from '~/common/utils/x-post-url';
import { buildYouTubeWatchUrl, parseYouTubeUrl } from '~/common/utils/youtube-url';
import type {
  DraftBundleFile,
  DraftBundlePaywall,
} from '~/lib/api/posts/types/post.types';
import { uiText } from '~/lib/i18n';
import { normalizePaidServiceReference } from '~/lib/paid-services/paths';
import { isRecord } from '~/lib/posts/home-posts.dto';

import type { RenderLinkPreview } from '../../renderer/types/post-renderer-resources.types';
import { resolvePostImage } from '../../renderer/utils/post-media';
import {
  createGoogleWorkspaceEmbedProps,
  googleWorkspacePropsFromShareMetadata,
} from '../blocks/google-workspace-embed-utils';
import { createInstagramEmbedProps } from '../blocks/instagram-embed-utils';
import {
  createNotionEmbedProps,
  notionPropsFromMetadata,
} from '../blocks/notion-embed-utils';
import {
  createThreadsEmbedProps,
  threadsPropsFromShareMetadata,
} from '../blocks/threads-embed-utils';
import { createXEmbedProps } from '../blocks/x-embed-utils';
import { createYouTubeEmbedProps } from '../blocks/youtube-embed-utils';
import { serializeCarouselItems } from '../media/image-carousel-editor-utils';
import { hydratePaywallSalePolicy } from '../paywall/paywall-sale-policy';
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
  filesById?: Record<
    string,
    Pick<
      DraftBundleFile,
      'id' | 'mimeType' | 'renderCache' | 'publicUrl' | 'nsfwStatus' | 'blockedReason'
    > &
      Partial<Pick<DraftBundleFile, 'width' | 'height' | 'blurhash' | 'dominantColorHex'>>
  >;
  linkPreviewsById?: Record<
    string,
    RenderLinkPreview & { id?: string; fetchedAt?: string | null }
  >;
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
      uiText('editor.postsWithMentionsInsideLinksOrNestedLinksCanT_9f0d8'),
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
          uiText(
            'editor.thisPostContainsUnsupportedInlineContentYourOriginalPostIs_990ff',
          ),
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
export function resolveEditorFileUrl(
  file:
    | Pick<DraftBundleFile, 'renderCache' | 'publicUrl' | 'nsfwStatus' | 'blockedReason'>
    | undefined,
): string {
  if (!file || resolvePostImage({ id: '', mimeType: null, ...file }).isNsfwBlocked)
    return '';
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

function listItem(
  item: ListItem,
  kind: ListBlock['kind'],
  start?: number,
): HydratedBlock {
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
    return {
      id: item.id,
      type: 'numberedListItem',
      ...(start !== undefined && { props: { start } }),
      content,
      children,
    };
  return { id: item.id, type: 'bulletListItem', content, children };
}
function unsupportedDetail(detail: string): never {
  throw new EditorHydrationError(
    uiText('editor.postsWithValueCanTBeEditedYetYourOriginal_c2284', { p0: detail }),
  );
}
function convertBlock(
  block: PostBlock,
  initial: PostEditorInitialValue,
): HydratedBlock[] {
  const id = block.id;
  switch (block.type) {
    case 'paidService': {
      const props = normalizePaidServiceReference(block);
      return props
        ? [{ id, type: 'paidService', props }]
        : unsupportedDetail('paidService');
    }
    case 'cryptoTicker': {
      const props = normalizeCryptoTickerIdentity(block);
      if (!props) return unsupportedDetail('cryptoTicker');
      return [{ id, type: 'cryptoTicker', props }];
    }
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
      if (block.anchorId) unsupportedDetail(uiText('editor.customHeadingAnchors_cedc3'));
      return [
        {
          id,
          type: 'heading',
          props: { ...propsFor(block), level: block.level },
          content: toEditorInline(block.content),
        },
      ];
    case 'quote':
      if (block.cite) unsupportedDetail(uiText('editor.quotesWithSources_1c1f5'));
      if (block.props?.textAlign && block.props.textAlign !== 'left')
        unsupportedDetail(uiText('editor.alignedQuotes_1c6a9'));
      return [
        {
          id,
          type: 'quote',
          content: toEditorInline(block.content),
        },
      ];
    case 'code':
      if (block.filename)
        unsupportedDetail(uiText('editor.codeBlocksWithFilenames_9e3bd'));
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
      return block.items.map((item, index) =>
        listItem(item, block.kind, index === 0 ? (block.start ?? 1) : undefined),
      );
    case 'table': {
      if (block.caption?.length)
        unsupportedDetail(uiText('editor.tablesWithHeadersOrCaptions_d82e4'));
      const hasHeaders = !!block.headers?.length;
      const rows = hasHeaders ? [{ cells: block.headers! }, ...block.rows] : block.rows;
      return [
        {
          id,
          type: 'table',
          props: propsFor(block),
          content: {
            type: 'tableContent',
            columnWidths: block.columnWidths?.map((width) => width ?? undefined),
            ...(hasHeaders && { headerRows: 1 }),
            rows: rows.map((row) => ({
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
    }
    case 'imageCarousel':
      return [
        {
          id,
          type: 'imageCarousel',
          props: {
            ...propsFor(block),
            itemsJson: serializeCarouselItems(block.items),
            align: block.align ?? '',
            textAlignment:
              block.align === 'stretch'
                ? propsFor(block).textAlignment
                : (block.align ?? propsFor(block).textAlignment),
            ...(block.props?.width ? { previewWidth: block.props.width } : {}),
          },
        },
      ];
    case 'image':
    case 'video': {
      const file = initial.filesById?.[block.fileId];
      const url = resolveEditorFileUrl(file);
      if (!url && !(block.type === 'image' && file))
        throw new EditorHydrationError(
          uiText('editor.weCouldnTLoadTheAttachmentsEditingHasStoppedTo_cb1e6'),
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
                fileId: block.fileId,
                nsfwBlocked: resolvePostImage(file).isNsfwBlocked,
                blurhash: resolvePostImage(file).blurhash ?? '',
                align: block.align ?? '',
                captionJson: block.caption ? JSON.stringify(block.caption) : '',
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
      const notion =
        createNotionEmbedProps(
          block.url || lookup?.url || '',
          block.title ?? lookup?.title ?? '',
        ) ||
        (lookup &&
          notionPropsFromMetadata(block.url || lookup.url, {
            ...lookup,
            title: block.title ?? lookup.title,
          }));
      if (notion)
        return [{ id, type: 'notionEmbed', props: { ...propsFor(block), ...notion } }];
      const workspace =
        createGoogleWorkspaceEmbedProps(
          block.url || lookup?.url || '',
          block.title ?? lookup?.title ?? '',
        ) ||
        (lookup &&
          googleWorkspacePropsFromShareMetadata(block.url || lookup.url, {
            ...lookup,
            title: block.title ?? lookup.title,
          }));
      if (workspace)
        return [
          {
            id,
            type: 'googleWorkspaceEmbed',
            props: { ...propsFor(block), ...workspace },
          },
        ];
      const youtube = createYouTubeEmbedProps(
        block.url || lookup?.url || '',
        block.title ?? lookup?.title ?? '',
      );
      if (youtube)
        return [{ id, type: 'youtubeEmbed', props: { ...propsFor(block), ...youtube } }];
      const x = createXEmbedProps(
        block.url || lookup?.url || '',
        block.title ?? lookup?.title ?? '',
      );
      if (x) return [{ id, type: 'xEmbed', props: { ...propsFor(block), ...x } }];
      const instagram = createInstagramEmbedProps(
        block.url || lookup?.url || '',
        block.title ?? lookup?.title ?? '',
      );
      if (instagram)
        return [
          { id, type: 'instagramEmbed', props: { ...propsFor(block), ...instagram } },
        ];
      const threadsUrl = block.url || lookup?.url || '';
      const threads =
        createThreadsEmbedProps(threadsUrl, block.title ?? lookup?.title ?? '') ||
        (lookup &&
          threadsPropsFromShareMetadata(threadsUrl, {
            ...lookup,
            title: block.title ?? lookup.title,
          }));
      if (threads)
        return [{ id, type: 'threadsEmbed', props: { ...propsFor(block), ...threads } }];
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
          uiText('editor.weCouldnTLoadTheOriginalPaidContentEditingHas_effcc'),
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
            salePolicyJson: hydratePaywallSalePolicy(paywall),
            optionsJson: JSON.stringify(
              paywall.options
                .filter((option) => option.isActive !== false)
                .map((option) => ({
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
      return unsupportedDetail(uiText('editor.htmlBlocks_0051d'));
    case 'embed': {
      if (block.provider === 'notion') {
        const notion = block.url
          ? createNotionEmbedProps(block.url, block.title)
          : undefined;
        if (notion)
          return [{ id, type: 'notionEmbed', props: { ...propsFor(block), ...notion } }];
        return unsupportedDetail(uiText('editor.embeddedBlocks_44d6b'));
      }
      if (block.provider === 'google-workspace') {
        const workspace = block.url
          ? createGoogleWorkspaceEmbedProps(block.url, block.title)
          : undefined;
        if (workspace)
          return [
            {
              id,
              type: 'googleWorkspaceEmbed',
              props: {
                ...propsFor(block),
                ...workspace,
                workspaceAspectRatio: block.workspaceAspectRatio ?? '16:9',
              },
            },
          ];
        return unsupportedDetail(uiText('editor.embeddedBlocks_44d6b'));
      }
      if (block.provider === 'instagram') {
        const url =
          block.url ??
          (block.shortcode &&
            buildInstagramPostUrl(block.shortcode, block.instagramKind));
        const instagram = url ? createInstagramEmbedProps(url, block.title) : undefined;
        if (instagram)
          return [
            { id, type: 'instagramEmbed', props: { ...propsFor(block), ...instagram } },
          ];
        return unsupportedDetail(uiText('editor.embeddedBlocks_44d6b'));
      }
      if (block.provider === 'threads') {
        const url =
          block.url ?? (block.shortcode && buildThreadsPostUrl(block.shortcode));
        const threads = url ? createThreadsEmbedProps(url, block.title) : undefined;
        if (threads)
          return [
            { id, type: 'threadsEmbed', props: { ...propsFor(block), ...threads } },
          ];
        return unsupportedDetail(uiText('editor.embeddedBlocks_44d6b'));
      }
      if (block.provider === 'x') {
        const url = block.url ?? (block.statusId && buildXPostUrl(block.statusId));
        const x = url ? createXEmbedProps(url, block.title) : undefined;
        if (x) return [{ id, type: 'xEmbed', props: { ...propsFor(block), ...x } }];
        return unsupportedDetail(uiText('editor.embeddedBlocks_44d6b'));
      }
      const youtubeUrl =
        (block.url && parseYouTubeUrl(block.url)?.url) ||
        (block.videoId && buildYouTubeWatchUrl(block.videoId, block.startSeconds));
      const youtube =
        block.provider === 'youtube' && youtubeUrl
          ? createYouTubeEmbedProps(youtubeUrl, block.title)
          : undefined;
      if (youtube)
        return [{ id, type: 'youtubeEmbed', props: { ...propsFor(block), ...youtube } }];
      return unsupportedDetail(uiText('editor.embeddedBlocks_44d6b'));
    }
    default:
      return unsupportedDetail(uiText('editor.unsupportedBlocks_4b690'));
  }
}

export function getInitialEditorBlocks(
  initial: PostEditorInitialValue = {},
): PartialPostEditorBlock[] {
  if (
    initial.structure &&
    (initial.structure.version !== 1 || !Array.isArray(initial.structure.blocks))
  )
    throw new EditorHydrationError(
      uiText('editor.thisDocumentFormatIsnTSupportedYetYourOriginalPost_07e7b'),
    );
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
