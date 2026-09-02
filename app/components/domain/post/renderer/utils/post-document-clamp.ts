import type { CSSProperties } from 'react';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';

export type ClampPlanItem = {
  blockId: string;
  mode: 'full' | 'partial';
  clampLines?: number;
};

export type ClampBlockWeights = Partial<Record<PostBlock['type'], number>>;

export type MeasuredBlockMeta = {
  textLines?: number;
  tableOverflowing?: boolean;
  codeOverflowing?: boolean;
};

export type MeasuredBlockMetaMap = Map<string, MeasuredBlockMeta>;

// 각 블록 유형별 클램프 계산 라인 사이즈
const DEFAULT_BLOCK_LINE_WEIGHTS: ClampBlockWeights = {
  image: 3,
  paywall: 3,
  video: 3,
  embed: 3,
  linkPreview: 3,
  table: 3,
};

export function isTextClampableBlock(block: PostBlock) {
  switch (block.type) {
    case 'paragraph':
    case 'heading':
    case 'quote':
    case 'list':
    case 'html':
    case 'embed':
      return true;
    default:
      return false;
  }
}

export function getLineClampStyle(lines: number): CSSProperties {
  return {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: lines,
    overflow: 'hidden',
  };
}

export function mergeBlockWeights(custom?: ClampBlockWeights): ClampBlockWeights {
  return {
    ...DEFAULT_BLOCK_LINE_WEIGHTS,
    ...custom,
  };
}

/** DOM 측정 전 첫 paint용 보수적 block meta (layout shift 방지) */
export function buildEstimatedBlockMeta(
  blocks: PostBlock[],
  blockLineWeights: ClampBlockWeights,
): MeasuredBlockMetaMap {
  const meta = new Map<string, MeasuredBlockMeta>();

  for (const block of blocks) {
    if (block.type === 'table') {
      meta.set(block.id, { tableOverflowing: false, textLines: 1 });
      continue;
    }
    if (block.type === 'code') {
      meta.set(block.id, { codeOverflowing: false, textLines: 1 });
      continue;
    }
    if (!isTextClampableBlock(block)) continue;

    const weightedCost = blockLineWeights[block.type];
    meta.set(block.id, {
      textLines: typeof weightedCost === 'number' ? weightedCost : 1,
    });
  }

  return meta;
}

export function buildClampPlan(params: {
  blocks: PostBlock[];
  measuredBlockMeta: MeasuredBlockMetaMap;
  textLineLimit: number;
  blockLineWeights: ClampBlockWeights;
}) {
  const { blocks, measuredBlockMeta, textLineLimit, blockLineWeights } = params;

  let remaining = textLineLimit;
  const plan: ClampPlanItem[] = [];
  let hasHidden = false;

  for (const block of blocks) {
    if (block.type === 'divider') {
      if (remaining > 0) {
        plan.push({
          blockId: block.id,
          mode: 'full',
        });
      } else {
        hasHidden = true;
      }
      continue;
    }

    const meta = measuredBlockMeta.get(block.id);

    if (block.type === 'table') {
      const isOverflowing = meta?.tableOverflowing === true;
      const measuredCost = meta?.textLines ?? 1;
      const weightedCost = blockLineWeights.table;
      const tableCost = typeof weightedCost === 'number' ? weightedCost : measuredCost;

      if (isOverflowing) {
        if (remaining > 0) {
          plan.push({
            blockId: block.id,
            mode: 'full',
          });
        }
        hasHidden = true;
        break;
      }

      if (tableCost <= remaining) {
        plan.push({
          blockId: block.id,
          mode: 'full',
        });
        remaining -= tableCost;
        continue;
      }

      hasHidden = true;
      break;
    }

    if (block.type === 'code') {
      const isOverflowing = meta?.codeOverflowing === true;
      const measuredCost = meta?.textLines ?? 1;
      const weightedCost = blockLineWeights.code;
      const codeCost = typeof weightedCost === 'number' ? weightedCost : measuredCost;

      if (isOverflowing) {
        if (remaining > 0) {
          plan.push({
            blockId: block.id,
            mode: 'full',
          });
        }
        hasHidden = true;
        break;
      }

      if (codeCost <= remaining) {
        plan.push({
          blockId: block.id,
          mode: 'full',
        });
        remaining -= codeCost;
        continue;
      }

      hasHidden = true;
      break;
    }

    const weightedCost = blockLineWeights[block.type];
    const cost = typeof weightedCost === 'number' ? weightedCost : (meta?.textLines ?? 1);

    if (cost <= remaining) {
      plan.push({
        blockId: block.id,
        mode: 'full',
      });
      remaining -= cost;
      continue;
    }

    if (remaining > 0 && isTextClampableBlock(block)) {
      plan.push({
        blockId: block.id,
        mode: 'partial',
        clampLines: remaining,
      });
    }

    hasHidden = true;
    break;
  }

  if (!hasHidden && plan.length < blocks.length) {
    hasHidden = true;
  }

  return {
    plan,
    hasHidden,
  };
}
