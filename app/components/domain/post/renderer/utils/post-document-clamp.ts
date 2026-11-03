import type { CSSProperties } from 'react';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';

import type { PostClampOptions } from '../types/post-renderer.types';

export type ClampPlanItem =
  | { blockId: string; mode: 'full' }
  | { blockId: string; mode: 'lines'; lines: number }
  | { blockId: string; mode: 'height'; maxHeight: number }
  | { blockId: string; mode: 'hidden' };

export type MeasuredBlockMeta = {
  textLines?: number;
  contentHeight?: number;
};

export type MeasuredBlockMetaMap = Map<string, MeasuredBlockMeta>;

export type ResolvedPostClampOptions = {
  lines: number;
  blockMaxHeight: { table: number; code: number };
  showExpand: boolean;
};

export const CLAMP_BASE_LINE_PX = 24;
const DEFAULT_LINE_LIMIT = 5;
const DEFAULT_BLOCK_MAX_HEIGHT = 240;
const ATOMIC_BLOCK_COST = 3;

function positiveNumber(value: number | undefined, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

export function resolveClampOptions(
  options?: false | PostClampOptions,
): ResolvedPostClampOptions {
  const value = options || undefined;
  return {
    lines:
      typeof value?.lines === 'number' && Number.isFinite(value.lines)
        ? Math.max(0, Math.floor(value.lines))
        : DEFAULT_LINE_LIMIT,
    blockMaxHeight: {
      table: positiveNumber(value?.blockMaxHeight?.table, DEFAULT_BLOCK_MAX_HEIGHT),
      code: positiveNumber(value?.blockMaxHeight?.code, DEFAULT_BLOCK_MAX_HEIGHT),
    },
    showExpand: value?.showExpand ?? true,
  };
}

export function isTextClampableBlock(block: PostBlock) {
  return (
    block.type === 'paragraph' ||
    block.type === 'heading' ||
    block.type === 'quote' ||
    block.type === 'list'
  );
}

export function isClampMeasureTarget(block: PostBlock) {
  return isTextClampableBlock(block) || block.type === 'table' || block.type === 'code';
}

export function getCodeLineCount(code: string) {
  return Math.max(1, code.split(/\r?\n/).length);
}

export function getLineClampStyle(lines: number): CSSProperties {
  return {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: lines,
    // Nested lists/flex rows do not reliably participate in WebKit line clamping.
    maxHeight: lines * CLAMP_BASE_LINE_PX,
    overflow: 'hidden',
  };
}

/** A text block costs at least one line, so blocks beyond this prefix cannot be visible. */
export function getMeasurementBlocks(
  blocks: PostBlock[],
  lineLimit: number,
): PostBlock[] {
  const candidates: PostBlock[] = [];
  let remaining = Math.max(0, Math.floor(lineLimit));

  for (const block of blocks) {
    if (remaining <= 0) break;
    if (block.type === 'divider') continue;

    // Include a boundary table/code block: height clipping can show it even if its cost is too high.
    if (isClampMeasureTarget(block)) candidates.push(block);
    remaining -= isTextClampableBlock(block)
      ? 1
      : block.type === 'code'
        ? getCodeLineCount(block.code)
        : ATOMIC_BLOCK_COST;
  }

  return candidates;
}

function isCompanionPreviewBlock(block: PostBlock) {
  return (
    block.type === 'image' ||
    block.type === 'imageCarousel' ||
    block.type === 'video' ||
    block.type === 'linkPreview' ||
    block.type === 'cryptoTicker' ||
    (block.type === 'embed' && block.provider === 'youtube')
  );
}

/** Text that already fits can keep the next media block; a clamped text block cannot. */
function textBeforeFits(
  plan: ClampPlanItem[],
  blocksById: ReadonlyMap<string, PostBlock>,
) {
  let hasText = false;
  for (const item of plan) {
    if (item.mode !== 'full') return false;
    const previous = blocksById.get(item.blockId);
    if (!previous || previous.type === 'divider') continue;
    if (!isTextClampableBlock(previous)) return false;
    hasText = true;
  }
  return hasText;
}

export function buildClampPlan({
  blocks,
  measuredBlockMeta = new Map(),
  options,
}: {
  blocks: PostBlock[];
  measuredBlockMeta?: ReadonlyMap<string, MeasuredBlockMeta>;
  options?: PostClampOptions;
}) {
  const resolved = resolveClampOptions(options);
  const blocksById = new Map(blocks.map((block) => [block.id, block]));
  const plan: ClampPlanItem[] = [];
  let remaining = resolved.lines;
  let stopped = false;
  let hasHidden = false;

  // Narrow masonry columns wrap the same text into more lines than the list.
  // Keep one following media block visible when that text still fits in the line budget.
  const revealCompanionBlock = (block: PostBlock) => {
    if (!isCompanionPreviewBlock(block) || !textBeforeFits(plan, blocksById))
      return false;
    plan.push({ blockId: block.id, mode: 'full' });
    stopped = true;
    return true;
  };

  for (const block of blocks) {
    if (stopped || remaining <= 0) {
      if (!stopped && revealCompanionBlock(block)) continue;
      plan.push({ blockId: block.id, mode: 'hidden' });
      hasHidden = true;
      stopped = true;
      continue;
    }

    if (block.type === 'divider') {
      plan.push({ blockId: block.id, mode: 'full' });
      continue;
    }

    const meta = measuredBlockMeta.get(block.id);
    if (block.type === 'table' || block.type === 'code') {
      const maxHeight = resolved.blockMaxHeight[block.type];
      if ((meta?.contentHeight ?? 0) > maxHeight) {
        plan.push({ blockId: block.id, mode: 'height', maxHeight });
        hasHidden = true;
        stopped = true;
        continue;
      }
    }

    const cost = isTextClampableBlock(block)
      ? Math.max(1, Math.ceil(meta?.textLines ?? 1))
      : block.type === 'code'
        ? getCodeLineCount(block.code)
        : ATOMIC_BLOCK_COST;

    if (cost <= remaining) {
      plan.push({ blockId: block.id, mode: 'full' });
      remaining -= cost;
      continue;
    }

    if (revealCompanionBlock(block)) continue;

    plan.push(
      isTextClampableBlock(block)
        ? { blockId: block.id, mode: 'lines', lines: remaining }
        : { blockId: block.id, mode: 'hidden' },
    );
    hasHidden = true;
    stopped = true;
  }

  return { plan, hasHidden };
}
