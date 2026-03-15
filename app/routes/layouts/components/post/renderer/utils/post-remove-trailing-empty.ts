import type { InlineNode, ParagraphBlock } from '~/common/types/post-blocks-v1.types';

import type { PostDocumentRendererProps } from '../types/post-renderer.types';

function inlineNodesToPlainText(nodes?: InlineNode[]) {
  return (nodes ?? [])
    .map((node) => {
      switch (node.type) {
        case 'text':
          return node.text;
        case 'mention':
          return `@${node.handle}`;
        case 'link':
          return inlineNodesToPlainText(node.children);
        case 'br':
          return '\n';
        default:
          return '';
      }
    })
    .join('');
}

function isEmptyParagraphBlock(block: unknown): block is ParagraphBlock {
  if (
    !block ||
    typeof block !== 'object' ||
    !('type' in block) ||
    !('content' in block) ||
    (block as ParagraphBlock).type !== 'paragraph'
  ) {
    return false;
  }

  const text = inlineNodesToPlainText((block as ParagraphBlock).content)
    .replace(/\u00A0/g, ' ')
    .trim();

  return text.length === 0;
}

export function removeTrailingEmptyParagraph(
  blocks: PostDocumentRendererProps['document']['blocks'],
) {
  if (!blocks.length) return blocks;

  const last = blocks[blocks.length - 1];
  if (!isEmptyParagraphBlock(last)) return blocks;

  return blocks.slice(0, -1);
}
