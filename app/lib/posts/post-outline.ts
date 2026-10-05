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
  sourceNodes: InlineNode[];
  paywallKey?: string;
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

export function getPostOutlineText(nodes: InlineNode[]): string {
  return inlineText(nodes).replace(/\s+/gu, ' ').trim();
}

/** Uses the same original document and accessible paywalls as the post body. */
export function buildPostOutline(
  document: PostDocumentV1 | null | undefined,
  paywallsByKey?: RenderPaywallsByKey,
): PostOutlineEntry[] {
  if (document?.version !== 1 || !Array.isArray(document.blocks)) return [];

  const units = buildRenderUnits({ document, paywallsByKey });
  const paywallKeys = new Map(
    units.flatMap((unit) =>
      unit.kind === 'paywall-group'
        ? unit.children.map((block) => [block, unit.paywallBlock.key] as const)
        : [],
    ),
  );
  const blocks = flattenBlocksForClamp(units);
  const headings = blocks.flatMap((block) => {
    if (block.type !== 'heading') return [];
    const title = getPostOutlineText(block.content);
    if (!title) return [];
    return [
      {
        blockId: block.id,
        anchorId: block.anchorId || block.id,
        title,
        level: block.level,
        sourceNodes: block.content,
        ...(paywallKeys.has(block) && { paywallKey: paywallKeys.get(block) }),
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

/** Prefer the uppermost visible heading; retain its section while reading long body text. */
export function findActivePostHeading(
  headings: { blockId: string; top: number; bottom: number }[],
  viewport: { top: number; bottom: number },
  documentBottom: number,
): string | null {
  if (documentBottom <= viewport.top || viewport.bottom <= viewport.top) return null;

  let previous: string | null = null;
  for (const heading of headings) {
    if (heading.bottom <= viewport.top) {
      previous = heading.blockId;
    } else if (heading.top < viewport.bottom) {
      return heading.blockId;
    } else {
      break;
    }
  }
  return previous;
}
