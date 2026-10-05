import type { PostBlock, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import type { RenderPaywallsByKey, RenderUnit } from '../types/post-renderer.types';
import type { PostDocumentI18nByBlockId } from './post-document-i18n';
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

/** Keep each paywall's translation map scoped to its own child block objects. */
export function buildRenderBlockI18nMaps(
  units: RenderUnit[],
  byBlockId?: PostDocumentI18nByBlockId | null,
): ReadonlyMap<PostBlock, PostDocumentI18nByBlockId | null | undefined> {
  const maps = new Map<PostBlock, PostDocumentI18nByBlockId | null | undefined>();
  for (const unit of units) {
    if (unit.kind === 'block') maps.set(unit.block, byBlockId);
    else {
      const map = (unit.paywall.i18nByBlockId ?? byBlockId) as
        | PostDocumentI18nByBlockId
        | null
        | undefined;
      for (const block of unit.children) maps.set(block, map);
    }
  }
  return maps;
}
