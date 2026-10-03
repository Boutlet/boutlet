import {
  parseGoogleFormsShareUrl,
  parseGoogleWorkspaceUrl,
  type WorkspaceService,
} from '~/common/utils/google-workspace-url';
import type { LinkPreviewApiResult } from '~/lib/api/posts/link-preview.api';

import {
  createPendingLinkPreviewProps,
  extractUrlOnlyFromParagraph,
} from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { instagramAwarePreviewDedupKey } from './instagram-embed-utils';

export type GoogleWorkspaceEditorProps = {
  url: string;
  title: string;
  documentId: string;
  workspaceService: WorkspaceService;
  workspaceKind: '' | 'chart';
  workspaceAspectRatio: '16:9' | '4:3';
};

export function createGoogleWorkspaceEmbedProps(
  value: string,
  title = '',
): GoogleWorkspaceEditorProps | undefined {
  const post = parseGoogleWorkspaceUrl(value);
  return post
    ? {
        url: post.url,
        title,
        documentId: post.documentId,
        workspaceService: post.service,
        workspaceKind: post.kind ?? '',
        workspaceAspectRatio: '16:9',
      }
    : undefined;
}

/** Normalize aliases while retaining sheet and range options that identify a view. */
export function googleWorkspaceAwarePreviewDedupKey(url: string): string {
  const post = parseGoogleWorkspaceUrl(url);
  const share = parseGoogleFormsShareUrl(url);
  return post
    ? `google-workspace:${post.url}`
    : share
      ? `google-forms-share:${share.token}`
      : instagramAwarePreviewDedupKey(url);
}

export function googleWorkspacePropsFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): GoogleWorkspaceEditorProps | undefined {
  const url = googleWorkspaceUrlFromParagraph(block);
  return url ? createGoogleWorkspaceEmbedProps(url) : undefined;
}

/** Short responder links retain the same authored-code and standalone URL rules. */
export function googleWorkspaceUrlFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): string | undefined {
  const url = extractUrlOnlyFromParagraph(block);
  if (!url || (!parseGoogleWorkspaceUrl(url) && !parseGoogleFormsShareUrl(url)))
    return undefined;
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

/** Only a matching server-resolved short link may establish a Forms destination. */
export function googleWorkspacePropsFromShareMetadata(
  url: string,
  result: Pick<LinkPreviewApiResult, 'url' | 'normalizedUrl' | 'title'> & {
    status: string;
  },
): GoogleWorkspaceEditorProps | undefined {
  const share = parseGoogleFormsShareUrl(url);
  if (
    !share ||
    result.status !== 'SUCCESS' ||
    parseGoogleFormsShareUrl(result.url)?.token !== share.token
  )
    return undefined;
  const resolved = createGoogleWorkspaceEmbedProps(
    result.normalizedUrl,
    result.title ?? '',
  );
  return resolved?.workspaceService === 'forms' ? resolved : undefined;
}

/** A descriptive label keeps an explicitly restored ordinary link from auto-embedding. */
export function createPlainGoogleWorkspaceLink(url: string, label: string) {
  return {
    type: 'paragraph' as const,
    content: [{ type: 'link' as const, href: url, content: label }],
    children: [],
  };
}

/** Only replace an empty paragraph; selections and surrounding prose use normal paste. */
export function insertGoogleWorkspaceEmbedFromPaste(
  editor: PostEditorInstance,
  value: string,
): boolean {
  const props = createGoogleWorkspaceEmbedProps(value);
  const share = parseGoogleFormsShareUrl(value);
  if ((!props && !share) || !editor.isEditable || editor.getSelectedText()) return false;
  const anchor = editor.getTextCursorPosition().block;
  if (anchor.type !== 'paragraph' || anchor.content.length || anchor.children.length)
    return false;
  const parent = editor.getParentBlock(anchor.id);
  if (parent && parent.type !== 'paywall') return false;
  editor.transact(() => {
    const inserted = editor.updateBlock(anchor.id, {
      ...(props
        ? { type: 'googleWorkspaceEmbed' as const, props: { ...anchor.props, ...props } }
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
