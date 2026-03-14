import type { CSSProperties } from 'react';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';

export type ClampPlanItem =
  | {
      blockId: string;
      mode: 'full';
    }
  | {
      blockId: string;
      mode: 'partial';
      clampLines: number;
    };

export type ClampBlockWeights = Partial<Record<PostBlock['type'], number>>;

// 이미지 / paywall 같은 블록의 "가상 라인 비용"
const DEFAULT_BLOCK_LINE_WEIGHTS: ClampBlockWeights = {
  image: 3,
  paywall: 3,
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

function getBlockCost(params: {
  block: PostBlock;
  measuredTextLines: Map<string, number>;
  blockLineWeights: ClampBlockWeights;
}) {
  const { block, measuredTextLines, blockLineWeights } = params;

  const weightedCost = blockLineWeights[block.type];
  if (typeof weightedCost === 'number') {
    return weightedCost;
  }

  return measuredTextLines.get(block.id) ?? 1;
}

export function buildClampPlan(params: {
  blocks: PostBlock[];
  measuredTextLines: Map<string, number>;
  textLineLimit: number;
  blockLineWeights: ClampBlockWeights;
}) {
  const { blocks, measuredTextLines, textLineLimit, blockLineWeights } = params;

  let remaining = textLineLimit;
  const plan: ClampPlanItem[] = [];
  let hasHidden = false;

  for (const block of blocks) {
    // divider는 budget 소모 없이 통과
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

    const cost = getBlockCost({
      block,
      measuredTextLines,
      blockLineWeights,
    });

    if (cost <= remaining) {
      plan.push({
        blockId: block.id,
        mode: 'full',
      });
      remaining -= cost;
      continue;
    }

    // 텍스트성 블록이면 남은 라인만큼 부분 클램프 가능
    if (remaining > 0 && isTextClampableBlock(block)) {
      plan.push({
        blockId: block.id,
        mode: 'partial',
        clampLines: remaining,
      });
    }

    // ✅ partial 이든 뒤 블록 미표시든 모두 "숨겨진 내용 있음"
    hasHidden = true;
    break;
  }

  // ✅ partial 없이 끝났더라도, 일부 블록이 계획에서 빠졌으면 hidden 처리
  if (!hasHidden && plan.length < blocks.length) {
    hasHidden = true;
  }

  return {
    plan,
    hasHidden,
  };
}
