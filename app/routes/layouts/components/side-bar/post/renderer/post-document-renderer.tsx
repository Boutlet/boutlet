import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import { PostBlockRenderer } from './post-block-renderer';
import type { PostDocumentRendererProps } from './types/post-renderer.types';
import {
  buildClampPlan,
  type ClampPlanItem,
  getLineClampStyle,
  isTextClampableBlock,
  mergeBlockWeights,
} from './utils/post-document-clamp';
import { removeTrailingEmptyParagraph } from './utils/post-remove-trailing-empty';

const DEFAULT_TEXT_LINE_LIMIT = 5;
const DEFAULT_BASE_LINE_PX = 24;

export function PostDocumentRenderer({
  document,
  filesById,
  imageMaxHeight,
  onImageFullscreen,
  className,
  clampEnabled = false,
  clampTextLines = DEFAULT_TEXT_LINE_LIMIT,
  clampBaseLinePx = DEFAULT_BASE_LINE_PX,
  clampBlockLineWeights,
}: PostDocumentRendererProps) {
  const { t } = useRootLoaderData();

  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const [measuredTextLines, setMeasuredTextLines] = useState<Map<string, number>>(
    () => new Map(),
  );
  const measureRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const mergedWeights = useMemo(
    () => mergeBlockWeights(clampBlockLineWeights),
    [clampBlockLineWeights],
  );

  const renderBlocks = useMemo(() => {
    if (!document?.blocks?.length) return [];
    return removeTrailingEmptyParagraph(document.blocks);
  }, [document]);

  const shouldClamp = clampEnabled && !expanded;

  useEffect(() => {
    if (!shouldClamp || renderBlocks.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReady(false);
      setMeasuredTextLines(new Map());
      return;
    }

    const next = new Map<string, number>();

    for (const block of renderBlocks) {
      if (!isTextClampableBlock(block)) continue;

      const el = measureRefs.current[block.id];
      if (!el) continue;

      const rect = el.getBoundingClientRect();
      const height = rect.height;
      const lines = Math.max(1, Math.ceil(height / clampBaseLinePx));

      next.set(block.id, lines);
    }

    setMeasuredTextLines(next);
    setReady(true);
  }, [renderBlocks, shouldClamp, clampBaseLinePx, filesById, imageMaxHeight]);

  const clampResult = useMemo(() => {
    if (renderBlocks.length === 0) {
      return {
        plan: [] as ClampPlanItem[],
        hasHidden: false,
      };
    }

    if (!shouldClamp) {
      return {
        plan: renderBlocks.map((block) => ({
          blockId: block.id,
          mode: 'full' as const,
        })),
        hasHidden: false,
      };
    }

    return buildClampPlan({
      blocks: renderBlocks,
      measuredTextLines,
      textLineLimit: clampTextLines,
      blockLineWeights: mergedWeights,
    });
  }, [renderBlocks, shouldClamp, measuredTextLines, clampTextLines, mergedWeights]);

  const planMap = useMemo(
    () =>
      new Map<string, ClampPlanItem>(
        clampResult.plan.map((item): [string, ClampPlanItem] => [item.blockId, item]),
      ),
    [clampResult.plan],
  );

  const visibleBlocks = useMemo(() => {
    if (!shouldClamp || !ready) {
      return renderBlocks;
    }

    return renderBlocks.filter((block) => planMap.has(block.id));
  }, [renderBlocks, shouldClamp, ready, planMap]);

  if (renderBlocks.length === 0) return null;

  return (
    <div className={cn('relative', className)}>
      <div className="space-y-1">
        {visibleBlocks.map((block) => {
          const planItem = planMap.get(block.id);

          if (shouldClamp && ready && planItem?.mode === 'partial') {
            return (
              <div key={block.id} style={getLineClampStyle(planItem.clampLines)}>
                <PostBlockRenderer
                  block={block}
                  filesById={filesById}
                  imageMaxHeight={imageMaxHeight}
                  onImageFullscreen={onImageFullscreen}
                />
              </div>
            );
          }

          return (
            <PostBlockRenderer
              key={block.id}
              block={block}
              filesById={filesById}
              imageMaxHeight={imageMaxHeight}
              onImageFullscreen={onImageFullscreen}
            />
          );
        })}
      </div>

      {clampEnabled && ready && clampResult.hasHidden && !expanded ? (
        <div>
          <Button
            variant="link"
            size="xs"
            className="px-0 text-brand"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(true);
            }}
          >
            {t.words.readMore}
          </Button>
        </div>
      ) : null}

      {shouldClamp ? (
        <div
          aria-hidden="true"
          className="pointer-events-none invisible absolute inset-0 -z-10 overflow-hidden"
        >
          <div className="space-y-1">
            {renderBlocks.map((block) => {
              if (!isTextClampableBlock(block)) return null;

              return (
                <div
                  key={`measure-${block.id}`}
                  ref={(node) => {
                    measureRefs.current[block.id] = node;
                  }}
                >
                  <PostBlockRenderer
                    block={block}
                    filesById={filesById}
                    imageMaxHeight={imageMaxHeight}
                    onImageFullscreen={onImageFullscreen}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
