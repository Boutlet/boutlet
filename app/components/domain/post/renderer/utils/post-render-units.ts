import type { PostBlock, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import type { RenderPaywallsByKey, RenderUnit } from '../types/post-renderer.types';
import { removeTrailingEmptyParagraph } from './post-remove-trailing-empty';

export function buildRenderUnits(params: {
  document: PostDocumentV1;
  paywallsByKey?: RenderPaywallsByKey;
}): RenderUnit[] {
  const { document, paywallsByKey } = params;

  const units: RenderUnit[] = [];

  for (const block of removeTrailingEmptyParagraph(document.blocks ?? [])) {
    if (block.type !== 'paywall') {
      units.push({
        kind: 'block',
        id: block.id,
        block,
      });
      continue;
    }

    const paywallBlock = block;
    const paywall = paywallsByKey?.[paywallBlock.key];
    const sourceChildren = paywall?.structure?.blocks ?? [];
    const children = removeTrailingEmptyParagraph(sourceChildren);

    if (paywall && sourceChildren.length > 0) {
      units.push({
        kind: 'paywall-group',
        id: paywallBlock.id,
        paywallBlock,
        paywall,
        children,
      });
      continue;
    }

    units.push({
      kind: 'block',
      id: block.id,
      block,
    });
  }

  return units;
}

export function flattenBlocksForClamp(units: RenderUnit[]): PostBlock[] {
  const blocks: PostBlock[] = [];

  for (const unit of units) {
    if (unit.kind === 'block') {
      blocks.push(unit.block);
      continue;
    }

    blocks.push(...unit.children);
  }

  return blocks;
}
