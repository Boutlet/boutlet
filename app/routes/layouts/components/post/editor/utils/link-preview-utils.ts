import type { BlockNoteEditor } from '@crispy43/blocknote-core';

import type { LinkPreviewStatus } from '~/common/types/post-blocks-v1.types';
import type { LinkPreviewApiResult } from '~/lib/api/posts/link-preview.api';

const STANDALONE_URL_PATTERN =
  /^(https?:\/\/[^\s]+|www\.[^\s]+\.[^\s]+|[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+(?:\/[^\s]*)?)$/i;

export type LinkPreviewBlockProps = {
  url: string;
  linkPreviewId: string;
  normalizedUrl: string;
  title: string;
  description: string;
  siteName: string;
  faviconUrl: string;
  imageJson: string;
  status: LinkPreviewStatus;
  fetchedAt: string;
};

type ParagraphLikeBlock = {
  id: string;
  type: string;
  content?: unknown;
  children?: unknown[];
};

type InlineTextNode = {
  type: 'text';
  text: string;
};

type InlineLinkNode = {
  type: 'link';
  href: string;
  content?: Array<{ type: string; text?: string }>;
};

function isStandaloneUrl(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return STANDALONE_URL_PATTERN.test(trimmed);
}

function normalizeCandidateUrl(text: string): string {
  const trimmed = text.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function normalizeUrlForDedup(url: string): string {
  try {
    return new URL(normalizeCandidateUrl(url)).href;
  } catch {
    return url.trim();
  }
}

function getLinkDisplayText(node: InlineLinkNode): string {
  return (node.content ?? [])
    .map((item) => (item.type === 'text' ? (item.text ?? '') : ''))
    .join('')
    .trim();
}

export function extractUrlOnlyFromParagraph(block: ParagraphLikeBlock): string | null {
  if (block.type !== 'paragraph') return null;
  if (Array.isArray(block.children) && block.children.length > 0) return null;

  const content = block.content;
  if (!Array.isArray(content) || content.length !== 1) return null;

  const node = content[0] as InlineTextNode | InlineLinkNode;

  if (node.type === 'text') {
    const text = node.text?.trim() ?? '';
    if (!isStandaloneUrl(text)) return null;
    return normalizeCandidateUrl(text);
  }

  if (node.type === 'link') {
    const href = node.href?.trim() ?? '';
    if (!isStandaloneUrl(href)) return null;
    const normalizedHref = normalizeCandidateUrl(href);
    const displayText = getLinkDisplayText(node);
    if (
      displayText &&
      normalizeUrlForDedup(displayText) !== normalizeUrlForDedup(normalizedHref)
    ) {
      return null;
    }
    return normalizedHref;
  }

  return null;
}

export function collectExistingLinkPreviewUrls(
  editor: BlockNoteEditor<any>,
): Set<string> {
  const urls = new Set<string>();

  editor.forEachBlock((block) => {
    if (block.type !== 'linkPreview') return true;
    const url = String(block.props?.url ?? '');
    const normalizedUrl = String(block.props?.normalizedUrl ?? '');
    if (url) urls.add(normalizeUrlForDedup(url));
    if (normalizedUrl) urls.add(normalizeUrlForDedup(normalizedUrl));
    return true;
  });

  return urls;
}

function mapApiStatus(status: LinkPreviewApiResult['status']): LinkPreviewStatus {
  switch (status) {
    case 'SUCCESS':
      return 'success';
    case 'BLOCKED':
      return 'blocked';
    case 'FAILED':
    default:
      return 'failed';
  }
}

export function mapApiResultToBlockProps(
  result: LinkPreviewApiResult,
): LinkPreviewBlockProps {
  return {
    url: result.url,
    linkPreviewId: result.id,
    normalizedUrl: result.normalizedUrl,
    title: result.title ?? '',
    description: result.description ?? '',
    siteName: result.siteName ?? '',
    faviconUrl: result.favicon ?? '',
    imageJson: result.image ? JSON.stringify({ url: result.image }) : '',
    status: mapApiStatus(result.status),
    fetchedAt: new Date().toISOString(),
  };
}

export function createPendingLinkPreviewProps(url: string): LinkPreviewBlockProps {
  const normalizedUrl = normalizeUrlForDedup(url);
  return {
    url,
    linkPreviewId: '',
    normalizedUrl,
    title: '',
    description: '',
    siteName: '',
    faviconUrl: '',
    imageJson: '',
    status: 'pending',
    fetchedAt: '',
  };
}

export function createFailedLinkPreviewProps(url: string): LinkPreviewBlockProps {
  return {
    ...createPendingLinkPreviewProps(url),
    status: 'failed',
    fetchedAt: new Date().toISOString(),
  };
}

export function parseLinkPreviewImageJson(imageJson?: string | null) {
  if (!imageJson) return null;
  try {
    const parsed = JSON.parse(imageJson) as {
      url?: string;
      width?: number;
      height?: number;
      alt?: string;
    };
    if (!parsed?.url) return null;
    return parsed;
  } catch {
    return null;
  }
}
