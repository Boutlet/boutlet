import { useMemo } from 'react';

import type { InlineNode } from '~/common/types/post-blocks-v1.types';
import {
  postInlineSourceHash,
  readPostInlineTranslation,
} from '~/common/utils/post-localization';

import type { PostDocumentI18nByBlockId, PostI18nLocale } from './post-document-i18n';

export interface LocalizedInlineNodesPayloadV1 {
  version: 1;
  sourceHash: string;
  nodes: InlineNode[];
}
export interface ResolvedInlineI18n {
  localizedNodes?: InlineNode[];
  plainText?: string;
}
type InlineTranslationArgs = {
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  blockId: string;
  key: string;
  locale?: PostI18nLocale | null;
  sourceNodes: InlineNode[];
};
export const inlineNodesSourceHash = async (nodes: InlineNode[]): Promise<string> =>
  postInlineSourceHash(nodes);

/** Pure validation makes rich translations identical in SSR and hydration. */
export function resolveInlineI18nSync(args: InlineTranslationArgs): ResolvedInlineI18n {
  if (!args.i18nByBlockId || !args.locale) return {};
  return readPostInlineTranslation({
    ...args,
    i18nByBlockId: args.i18nByBlockId,
    locale: args.locale,
  }) as ResolvedInlineI18n;
}
export async function readBlockI18nInlineNodes(args: {
  i18nByBlockId: unknown;
  blockId: string;
  key: string;
  locale: PostI18nLocale;
  sourceNodes: InlineNode[];
}): Promise<InlineNode[] | undefined> {
  return readPostInlineTranslation(args).localizedNodes as InlineNode[] | undefined;
}
/** Keep the existing async API for consumers outside rendering. */
export async function resolveInlineI18n(
  args: InlineTranslationArgs,
): Promise<ResolvedInlineI18n> {
  return resolveInlineI18nSync(args);
}
export function useResolveInlineI18n(args: InlineTranslationArgs): ResolvedInlineI18n {
  const { i18nByBlockId, blockId, key, locale, sourceNodes } = args;
  return useMemo(
    () => resolveInlineI18nSync({ i18nByBlockId, blockId, key, locale, sourceNodes }),
    [i18nByBlockId, blockId, key, locale, sourceNodes],
  );
}

function looksLikeUrl(text: string): boolean {
  return /^https?:\/\//i.test(text);
}

function applyTextToLinkChildren(children: InlineNode[], text: string): InlineNode[] {
  if (!children.length) {
    return [{ type: 'text', text }];
  }

  if (children.length === 1 && children[0].type === 'text') {
    return [{ ...children[0], text }];
  }

  const firstText = children.find(
    (child): child is Extract<InlineNode, { type: 'text' }> => child.type === 'text',
  );
  if (firstText) {
    return [{ ...firstText, text }];
  }

  return [{ type: 'text', text }];
}

export function applyI18nPlainTextToInlineNodes(
  nodes: InlineNode[] | undefined,
  plainText: string,
): InlineNode[] | null {
  const text = plainText.trim();
  if (!text) return null;

  if (!nodes?.length) {
    if (looksLikeUrl(text)) {
      return [{ type: 'link', href: text, children: [{ type: 'text', text }] }];
    }
    return [{ type: 'text', text }];
  }

  if (nodes.length === 1) {
    const node = nodes[0];
    switch (node.type) {
      case 'text':
        return [{ ...node, text }];
      case 'link': {
        const href = looksLikeUrl(text) ? text : node.href;
        return [
          { ...node, href, children: applyTextToLinkChildren(node.children, text) },
        ];
      }
      case 'mention':
        return nodes;
      case 'br':
        return [{ type: 'text', text }];
      default:
        return null;
    }
  }

  return [{ type: 'text', text }];
}
