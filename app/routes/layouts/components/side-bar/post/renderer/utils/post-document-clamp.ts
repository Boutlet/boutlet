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
};

export type MeasuredBlockMetaMap = Map<string, MeasuredBlockMeta>;

// 각 블록 유형별 기본 라인 비용 설정
const DEFAULT_BLOCK_LINE_WEIGHTS: ClampBlockWeights = {
  image: 3,
  paywall: 3,
  video: 4,
  embed: 3,
  table: 3,
};

export function isTextClampableBlock(block: PostBlock) {
  switch (block.type) {
    case 'paragraph':
    case 'heading':
    case 'quote':
    case 'list':
    case 'code':
    case 'html':
    case 'table':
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
    // 구분선은 남은 예산이 있으면 보여주고, 없으면 숨김 처리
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

    // 테이블 블록은 별도의 처리 로직 적용
    if (block.type === 'table') {
      const isOverflowing = meta?.tableOverflowing === true;
      const tableCost = blockLineWeights.table ?? 3;
      if (isOverflowing) {
        // 남은 budget이 있으면 이 테이블까지 보여주고 종료
        if (remaining > 0) {
          plan.push({
            blockId: block.id,
            mode: 'full',
          });
        }
        hasHidden = true;
        break;
      }
      // overflow 안 하면 3줄 비용 취급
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
