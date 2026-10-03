import { parseXPostUrl } from '~/common/utils/x-post-url';

import {
  extractUrlOnlyFromParagraph,
  normalizeUrlForDedup,
} from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';

export type XEditorProps = {
  url: string;
  title: string;
  statusId: string;
};

export function createXEmbedProps(value: string, title = ''): XEditorProps | undefined {
  const post = parseXPostUrl(value);
  return post ? { url: post.url, title, statusId: post.statusId } : undefined;
}

/** Twitter/X aliases and media links identify the same official post. */
export function xAwarePreviewDedupKey(url: string): string {
  const post = parseXPostUrl(url);
  return post ? `x:${post.statusId}` : normalizeUrlForDedup(url);
}

export function xPropsFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): XEditorProps | undefined {
  const url = extractUrlOnlyFromParagraph(block);
  if (!url) return undefined;
  type Inline = { type?: string; styles?: { code?: boolean }; content?: Inline[] };
  const node = Array.isArray(block.content) ? (block.content[0] as Inline) : undefined;
  // Code-styled URLs are authored content, including a coded link label.
  if (
    node?.styles?.code ||
    (node?.type === 'link' &&
      Array.isArray(node.content) &&
      node.content.some((child) => child?.styles?.code))
  )
    return undefined;
  return createXEmbedProps(url);
}

/** A descriptive label keeps an explicitly restored ordinary link from auto-embedding. */
export function createPlainXLink(url: string, label: string) {
  return {
    type: 'paragraph' as const,
    content: [{ type: 'link' as const, href: url, content: label }],
    children: [],
  };
}

/** Only replace an empty paragraph; selections and surrounding prose use normal paste. */
export function insertXEmbedFromPaste(
  editor: PostEditorInstance,
  value: string,
): boolean {
  const props = createXEmbedProps(value);
  if (!props || !editor.isEditable || editor.getSelectedText()) return false;
  const anchor = editor.getTextCursorPosition().block;
  if (anchor.type !== 'paragraph' || anchor.content.length || anchor.children.length)
    return false;
  const parent = editor.getParentBlock(anchor.id);
  if (parent && parent.type !== 'paywall') return false;
  editor.transact(() => {
    const inserted = editor.updateBlock(anchor.id, {
      type: 'xEmbed',
      props: { ...anchor.props, ...props },
    });
    const next = editor.insertBlocks([{ type: 'paragraph' }], inserted, 'after')[0];
    editor.setTextCursorPosition(next, 'start');
  });
  editor.focus();
  return true;
}
