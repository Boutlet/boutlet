import {
  type InstagramPostKind,
  parseInstagramPostUrl,
} from '~/common/utils/instagram-post-url';

import { extractUrlOnlyFromParagraph } from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { threadsAwarePreviewDedupKey } from './threads-embed-utils';

export type InstagramEditorProps = {
  url: string;
  title: string;
  shortcode: string;
  instagramKind: InstagramPostKind;
};

export function createInstagramEmbedProps(
  value: string,
  title = '',
): InstagramEditorProps | undefined {
  const post = parseInstagramPostUrl(value);
  return post
    ? { url: post.url, title, shortcode: post.shortcode, instagramKind: post.kind }
    : undefined;
}

/** Tracking parameters and Instagram domains identify the same official post. */
export function instagramAwarePreviewDedupKey(url: string): string {
  const post = parseInstagramPostUrl(url);
  return post ? `instagram:${post.shortcode}` : threadsAwarePreviewDedupKey(url);
}

export function instagramPropsFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): InstagramEditorProps | undefined {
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
  return createInstagramEmbedProps(url);
}

/** A descriptive label keeps an explicitly restored ordinary link from auto-embedding. */
export function createPlainInstagramLink(url: string, label: string) {
  return {
    type: 'paragraph' as const,
    content: [{ type: 'link' as const, href: url, content: label }],
    children: [],
  };
}

/** Only replace an empty paragraph; selections and surrounding prose use normal paste. */
export function insertInstagramEmbedFromPaste(
  editor: PostEditorInstance,
  value: string,
): boolean {
  const props = createInstagramEmbedProps(value);
  if (!props || !editor.isEditable || editor.getSelectedText()) return false;
  const anchor = editor.getTextCursorPosition().block;
  if (anchor.type !== 'paragraph' || anchor.content.length || anchor.children.length)
    return false;
  const parent = editor.getParentBlock(anchor.id);
  if (parent && parent.type !== 'paywall') return false;
  editor.transact(() => {
    const inserted = editor.updateBlock(anchor.id, {
      type: 'instagramEmbed',
      props: { ...anchor.props, ...props },
    });
    const next = editor.insertBlocks([{ type: 'paragraph' }], inserted, 'after')[0];
    editor.setTextCursorPosition(next, 'start');
  });
  editor.focus();
  return true;
}
