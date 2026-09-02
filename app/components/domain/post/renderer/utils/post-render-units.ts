import type {
  PaywallBlock,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';

import type { RenderPaywallsByKey, RenderUnit } from '../types/post-renderer.types';

export function buildRenderUnits(params: {
  document: PostDocumentV1;
  paywallsByKey?: RenderPaywallsByKey;
}): RenderUnit[] {
  const { document, paywallsByKey } = params;

  const units: RenderUnit[] = [];

  for (const block of document.blocks ?? []) {
    if (block.type !== 'paywall') {
      units.push({
        kind: 'block',
        id: block.id,
        block,
      });
      continue;
    }

    const paywallBlock = block as PaywallBlock;
    const paywall = paywallsByKey?.[paywallBlock.key];
    const children = paywall?.structure?.blocks ?? [];

    if (paywall && children.length > 0) {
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
