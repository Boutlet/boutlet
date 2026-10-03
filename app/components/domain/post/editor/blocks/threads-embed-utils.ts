import { parseThreadsPostUrl } from '~/common/utils/threads-post-url';

import { extractUrlOnlyFromParagraph } from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { xAwarePreviewDedupKey } from './x-embed-utils';

export type ThreadsEditorProps = {
  url: string;
  title: string;
  shortcode: string;
};

export function createThreadsEmbedProps(
  value: string,
  title = '',
): ThreadsEditorProps | undefined {
  const post = parseThreadsPostUrl(value);
  return post ? { url: post.url, title, shortcode: post.shortcode } : undefined;
}

/** Current and legacy Threads domains identify the same official post. */
export function threadsAwarePreviewDedupKey(url: string): string {
  const post = parseThreadsPostUrl(url);
  return post ? `threads:${post.shortcode}` : xAwarePreviewDedupKey(url);
}

export function threadsPropsFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): ThreadsEditorProps | undefined {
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
  return createThreadsEmbedProps(url);
}

/** A descriptive label keeps an explicitly restored ordinary link from auto-embedding. */
export function createPlainThreadsLink(url: string, label: string) {
  return {
    type: 'paragraph' as const,
    content: [{ type: 'link' as const, href: url, content: label }],
    children: [],
  };
}

/** Only replace an empty paragraph; selections and surrounding prose use normal paste. */
export function insertThreadsEmbedFromPaste(
  editor: PostEditorInstance,
  value: string,
): boolean {
  const props = createThreadsEmbedProps(value);
  if (!props || !editor.isEditable || editor.getSelectedText()) return false;
  const anchor = editor.getTextCursorPosition().block;
  if (anchor.type !== 'paragraph' || anchor.content.length || anchor.children.length)
    return false;
  const parent = editor.getParentBlock(anchor.id);
  if (parent && parent.type !== 'paywall') return false;
  editor.transact(() => {
    const inserted = editor.updateBlock(anchor.id, {
      type: 'threadsEmbed',
      props: { ...anchor.props, ...props },
    });
    const next = editor.insertBlocks([{ type: 'paragraph' }], inserted, 'after')[0];
    editor.setTextCursorPosition(next, 'start');
  });
  editor.focus();
  return true;
}
