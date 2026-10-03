import { parseNotionResolvableUrl, parseNotionUrl } from '~/common/utils/notion-url';
import type { LinkPreviewApiResult } from '~/lib/api/posts/link-preview.api';

import {
  createPendingLinkPreviewProps,
  extractUrlOnlyFromParagraph,
} from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { googleWorkspaceAwarePreviewDedupKey } from './google-workspace-embed-utils';

export type NotionEditorProps = { url: string; title: string; documentId: string };

export function createNotionEmbedProps(
  value: string,
  title = '',
): NotionEditorProps | undefined {
  const page = parseNotionUrl(value);
  return page ? { url: page.url, title, documentId: page.documentId } : undefined;
}

export function notionAwarePreviewDedupKey(url: string): string {
  const page = parseNotionUrl(url);
  const candidate = parseNotionResolvableUrl(url);
  return page
    ? `notion:${page.url}`
    : candidate
      ? `notion-resolve:${candidate.url}`
      : googleWorkspaceAwarePreviewDedupKey(url);
}

/** Ordinary labels and authored code keep the writer's intent. */
export function notionUrlFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): string | undefined {
  const url = extractUrlOnlyFromParagraph(block);
  if (!url || (!parseNotionUrl(url) && !parseNotionResolvableUrl(url))) return undefined;
  type Inline = { type?: string; styles?: { code?: boolean }; content?: Inline[] };
  const node = Array.isArray(block.content) ? (block.content[0] as Inline) : undefined;
  if (
    node?.styles?.code ||
    (node?.type === 'link' &&
      Array.isArray(node.content) &&
      node.content.some((child) => child?.styles?.code))
  )
    return undefined;
  return url;
}

export function notionPropsFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): NotionEditorProps | undefined {
  const url = notionUrlFromParagraph(block);
  return url ? createNotionEmbedProps(url) : undefined;
}

/** A successful response must belong to this candidate and resolve to a supported page. */
export function notionPropsFromMetadata(
  url: string,
  result: Pick<LinkPreviewApiResult, 'url' | 'normalizedUrl' | 'title'> & {
    status: string;
  },
): NotionEditorProps | undefined {
  const candidate = parseNotionResolvableUrl(url);
  if (
    !candidate ||
    result.status !== 'SUCCESS' ||
    parseNotionResolvableUrl(result.url)?.url !== candidate.url
  )
    return undefined;
  const page = createNotionEmbedProps(result.normalizedUrl, result.title ?? '');
  if (!page || (candidate.documentId && candidate.documentId !== page.documentId))
    return undefined;
  return page;
}

export function createPlainNotionLink(url: string, label: string) {
  return {
    type: 'paragraph' as const,
    content: [{ type: 'link' as const, href: url, content: label }],
    children: [],
  };
}

/** Only an empty, unselected paragraph may become an atomic widget. */
export function insertNotionEmbedFromPaste(
  editor: PostEditorInstance,
  value: string,
): boolean {
  const props = createNotionEmbedProps(value);
  const candidate = parseNotionResolvableUrl(value);
  if ((!props && !candidate) || !editor.isEditable || editor.getSelectedText())
    return false;
  const anchor = editor.getTextCursorPosition().block;
  if (anchor.type !== 'paragraph' || anchor.content.length || anchor.children.length)
    return false;
  const parent = editor.getParentBlock(anchor.id);
  if (parent && parent.type !== 'paywall') return false;
  editor.transact(() => {
    const inserted = editor.updateBlock(anchor.id, {
      ...(props
        ? { type: 'notionEmbed' as const, props: { ...anchor.props, ...props } }
        : {
            type: 'linkPreview' as const,
            props: { ...anchor.props, ...createPendingLinkPreviewProps(candidate!.url) },
          }),
    });
    const next = editor.insertBlocks([{ type: 'paragraph' }], inserted, 'after')[0];
    editor.setTextCursorPosition(next, 'start');
  });
  editor.focus();
  return true;
}
