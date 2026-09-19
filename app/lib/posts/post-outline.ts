import type {
  HeadingBlock,
  InlineNode,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import type { RenderPaywallsByKey } from '~/components/domain/post/renderer/types/post-renderer.types';
import {
  buildRenderUnits,
  flattenBlocksForClamp,
} from '~/components/domain/post/renderer/utils/post-render-units';

export interface PostOutlineEntry {
  blockId: string;
  anchorId: string;
  title: string;
  level: HeadingBlock['level'];
  depth: number;
}

function inlineText(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return node.text;
        case 'mention':
          return `@${node.handle}`;
        case 'link':
          return inlineText(node.children);
        case 'br':
          return ' ';
        default:
          return '';
      }
    })
    .join('');
}

/** Uses the same original document and accessible paywalls as the post body. */
export function buildPostOutline(
  document: PostDocumentV1 | null | undefined,
  paywallsByKey?: RenderPaywallsByKey,
): PostOutlineEntry[] {
  if (document?.version !== 1 || !Array.isArray(document.blocks)) return [];

  const blocks = flattenBlocksForClamp(buildRenderUnits({ document, paywallsByKey }));
  const headings = blocks.flatMap((block) => {
    if (block.type !== 'heading') return [];
    const title = inlineText(block.content).replace(/\s+/gu, ' ').trim();
    if (!title) return [];
    return [
      {
        blockId: block.id,
        anchorId: block.anchorId || block.id,
        title,
        level: block.level,
      },
    ];
  });
  const levels = [...new Set(headings.map((heading) => heading.level))].sort(
    (left, right) => left - right,
  );

  return headings.map((heading) => ({
    ...heading,
    depth: levels.indexOf(heading.level),
  }));
}
