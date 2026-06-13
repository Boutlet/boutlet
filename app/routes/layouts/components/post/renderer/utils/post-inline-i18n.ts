import type { InlineNode } from '~/common/types/post-blocks-v1.types';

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
