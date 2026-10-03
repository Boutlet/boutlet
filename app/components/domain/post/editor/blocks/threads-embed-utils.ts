import {
  parseThreadsPostUrl,
  parseThreadsShareUrl,
} from '~/common/utils/threads-post-url';
import type { LinkPreviewApiResult } from '~/lib/api/posts/link-preview.api';

import {
  createPendingLinkPreviewProps,
  extractUrlOnlyFromParagraph,
} from '../../renderer/utils/link-preview-utils';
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
  const share = parseThreadsShareUrl(url);
  return post
    ? `threads:${post.shortcode}`
    : share
      ? `threads-share:${share.token}`
      : xAwarePreviewDedupKey(url);
}

export function threadsPropsFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): ThreadsEditorProps | undefined {
  const url = threadsUrlFromParagraph(block);
  return url ? createThreadsEmbedProps(url) : undefined;
}

/** Share links keep the same standalone/code opt-outs as canonical post links. */
export function threadsUrlFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): string | undefined {
  const url = extractUrlOnlyFromParagraph(block);
  if (!url || (!parseThreadsPostUrl(url) && !parseThreadsShareUrl(url))) return undefined;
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
  return url;
}

/** A share token is never a shortcode: only the server-resolved post URL is trusted. */
export function threadsPropsFromShareMetadata(
  url: string,
  result: Pick<LinkPreviewApiResult, 'url' | 'normalizedUrl' | 'title'> & {
    status: string;
  },
): ThreadsEditorProps | undefined {
  const share = parseThreadsShareUrl(url);
  if (
    !share ||
    result.status !== 'SUCCESS' ||
    parseThreadsShareUrl(result.url)?.token !== share.token
  )
    return undefined;
  return createThreadsEmbedProps(result.normalizedUrl, result.title ?? '');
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
  const share = parseThreadsShareUrl(value);
  if ((!props && !share) || !editor.isEditable || editor.getSelectedText()) return false;
  const anchor = editor.getTextCursorPosition().block;
  if (anchor.type !== 'paragraph' || anchor.content.length || anchor.children.length)
    return false;
  const parent = editor.getParentBlock(anchor.id);
  if (parent && parent.type !== 'paywall') return false;
  editor.transact(() => {
    const inserted = editor.updateBlock(anchor.id, {
      ...(props
        ? { type: 'threadsEmbed' as const, props: { ...anchor.props, ...props } }
        : {
            type: 'linkPreview' as const,
            props: { ...anchor.props, ...createPendingLinkPreviewProps(share!.url) },
          }),
    });
    const next = editor.insertBlocks([{ type: 'paragraph' }], inserted, 'after')[0];
    editor.setTextCursorPosition(next, 'start');
  });
  editor.focus();
  return true;
}
