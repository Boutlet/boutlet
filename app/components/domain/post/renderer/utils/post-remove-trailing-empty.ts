import type { InlineNode, PostBlock } from '~/common/types/post-blocks-v1.types';

function inlineNodesToPlainText(nodes: InlineNode[]): string {
  return nodes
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

export function removeTrailingEmptyParagraph(blocks: PostBlock[]): PostBlock[] {
  let end = blocks.length;
  while (end > 0) {
    const block = blocks[end - 1];
    if (
      block.type !== 'paragraph' ||
      inlineNodesToPlainText(block.content)
        .replace(/\u00A0/g, ' ')
        .trim().length > 0
    ) {
      break;
    }
    end -= 1;
  }
  return end === blocks.length ? blocks : blocks.slice(0, end);
}
