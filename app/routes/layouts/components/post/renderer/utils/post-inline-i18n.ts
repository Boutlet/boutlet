import { useEffect, useState } from 'react';

import type { InlineNode } from '~/common/types/post-blocks-v1.types';
import { sha256Hex } from '~/lib/crypto/sha256';

import type { PostDocumentI18nByBlockId, PostI18nLocale } from './post-document-i18n';
import { readBlockI18nText } from './post-document-i18n';

const POST_INLINE_I18N_PAYLOAD_VERSION = 1;

export interface LocalizedInlineNodesPayloadV1 {
  version: typeof POST_INLINE_I18N_PAYLOAD_VERSION;
  sourceHash: string;
  nodes: InlineNode[];
}

export interface ResolvedInlineI18n {
  localizedNodes?: InlineNode[];
  plainText?: string;
}

const stableJsonValue = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stableJsonValue);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, nested]) => [key, stableJsonValue(nested)]),
  );
};

export const inlineNodesSourceHash = (nodes: InlineNode[]): Promise<string> =>
  sha256Hex(JSON.stringify(stableJsonValue(nodes)));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const isInlineNode = (value: unknown): value is InlineNode => {
  if (!isRecord(value) || typeof value.type !== 'string') return false;

  switch (value.type) {
    case 'text':
      return typeof value.text === 'string';
    case 'link':
      return (
        typeof value.href === 'string' &&
        Array.isArray(value.children) &&
        value.children.every(isInlineNode)
      );
    case 'mention':
      return typeof value.handle === 'string';
    case 'br':
      return true;
    default:
      return false;
  }
};

const isLocalizedInlineNodesPayload = (
  value: unknown,
): value is LocalizedInlineNodesPayloadV1 =>
  isRecord(value) &&
  value.version === POST_INLINE_I18N_PAYLOAD_VERSION &&
  typeof value.sourceHash === 'string' &&
  Array.isArray(value.nodes) &&
  value.nodes.every(isInlineNode);

const stableJsonEquals = (a: unknown, b: unknown): boolean =>
  JSON.stringify(stableJsonValue(a)) === JSON.stringify(stableJsonValue(b));

const localizedNodesMatchSourceStructure = (
  sourceNodes: InlineNode[],
  localizedNodes: InlineNode[],
): boolean => {
  if (sourceNodes.length !== localizedNodes.length) return false;

  return sourceNodes.every((sourceNode, index) => {
    const localizedNode = localizedNodes[index];
    if (!localizedNode || localizedNode.type !== sourceNode.type) return false;

    if (sourceNode.type !== 'text' || localizedNode.type !== 'text') {
      return stableJsonEquals(sourceNode, localizedNode);
    }

    const { text: sourceText, ...sourceMetadata } = sourceNode;
    const { text: _localizedText, ...localizedMetadata } = localizedNode;
    if (!stableJsonEquals(sourceMetadata, localizedMetadata)) return false;

    return sourceNode.marks?.code !== true || localizedNode.text === sourceText;
  });
};

const inlineI18nStorageKey = (key: string): string => `$inline:${key}`;

export async function readBlockI18nInlineNodes({
  i18nByBlockId,
  blockId,
  key,
  locale,
  sourceNodes,
}: {
  i18nByBlockId: unknown;
  blockId: string;
  key: string;
  locale: PostI18nLocale;
  sourceNodes: InlineNode[];
}): Promise<InlineNode[] | undefined> {
  if (!isRecord(i18nByBlockId)) return undefined;
  const byBlock = i18nByBlockId[blockId];
  if (!isRecord(byBlock)) return undefined;
  const byKey = byBlock[inlineI18nStorageKey(key)];
  if (!isRecord(byKey)) return undefined;
  const payload = byKey[locale];
  if (!isLocalizedInlineNodesPayload(payload)) return undefined;
  if (payload.sourceHash !== (await inlineNodesSourceHash(sourceNodes))) return undefined;
  if (!localizedNodesMatchSourceStructure(sourceNodes, payload.nodes)) return undefined;
  return payload.nodes;
}

export async function resolveInlineI18n({
  i18nByBlockId,
  blockId,
  key,
  locale,
  sourceNodes,
}: {
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  blockId: string;
  key: string;
  locale?: PostI18nLocale | null;
  sourceNodes: InlineNode[];
}): Promise<ResolvedInlineI18n> {
  if (!i18nByBlockId || !locale) return {};

  const localizedNodes = await readBlockI18nInlineNodes({
    i18nByBlockId,
    blockId,
    key,
    locale,
    sourceNodes,
  });
  if (localizedNodes) return { localizedNodes };

  return {
    plainText: readBlockI18nText(i18nByBlockId, blockId, key, locale),
  };
}

type ResolveInlineI18nParams = {
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  blockId: string;
  key: string;
  locale?: PostI18nLocale | null;
  sourceNodes: InlineNode[];
};

type ResolvedInlineI18nState = ResolveInlineI18nParams & {
  value: ResolvedInlineI18n;
};

const resolvePlainTextFallback = ({
  i18nByBlockId,
  blockId,
  key,
  locale,
}: ResolveInlineI18nParams): ResolvedInlineI18n => {
  if (!i18nByBlockId || !locale) return {};
  return {
    plainText: readBlockI18nText(i18nByBlockId, blockId, key, locale),
  };
};

/** Web Crypto 검증 완료 전에는 동일한 SSR/클라이언트 plain-text fallback을 반환한다. */
export function useResolvedInlineI18n({
  i18nByBlockId,
  blockId,
  key,
  locale,
  sourceNodes,
}: ResolveInlineI18nParams): ResolvedInlineI18n {
  const [resolved, setResolved] = useState<ResolvedInlineI18nState | null>(null);
  const fallback = resolvePlainTextFallback({
    i18nByBlockId,
    blockId,
    key,
    locale,
    sourceNodes,
  });

  useEffect(() => {
    if (!i18nByBlockId || !locale) return;

    let active = true;
    void resolveInlineI18n({
      i18nByBlockId,
      blockId,
      key,
      locale,
      sourceNodes,
    })
      .then((value) => {
        if (!active) return;
        setResolved({
          i18nByBlockId,
          blockId,
          key,
          locale,
          sourceNodes,
          value,
        });
      })
      .catch(() => {
        if (!active) return;
        setResolved({
          i18nByBlockId,
          blockId,
          key,
          locale,
          sourceNodes,
          value: resolvePlainTextFallback({
            i18nByBlockId,
            blockId,
            key,
            locale,
            sourceNodes,
          }),
        });
      });

    return () => {
      active = false;
    };
  }, [i18nByBlockId, blockId, key, locale, sourceNodes]);

  const isCurrent =
    resolved?.i18nByBlockId === i18nByBlockId &&
    resolved.blockId === blockId &&
    resolved.key === key &&
    resolved.locale === locale &&
    resolved.sourceNodes === sourceNodes;

  return isCurrent ? resolved.value : fallback;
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
