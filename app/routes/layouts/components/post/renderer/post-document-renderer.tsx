import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, debounce } from '~/lib/utils';

import { PostBlockRenderer } from './post-block-renderer';
import type { PostDocumentRendererProps } from './types/post-renderer.types';
import {
  buildClampPlan,
  type ClampPlanItem,
  getLineClampStyle,
  isTextClampableBlock,
  type MeasuredBlockMeta,
  mergeBlockWeights,
} from './utils/post-document-clamp';
import { removeTrailingEmptyParagraph } from './utils/post-remove-trailing-empty';

const DEFAULT_TEXT_LINE_LIMIT = 5;
const DEFAULT_BASE_LINE_PX = 24;

export default function PostDocumentRenderer({
  document,
  filesById,
  imageMaxHeight,
  onImageFullscreen,
  clampEnabled = false,
  clampTextLines = DEFAULT_TEXT_LINE_LIMIT,
  clampBaseLinePx = DEFAULT_BASE_LINE_PX,
  clampBlockLineWeights,
  clampTableMaxHeight,
  className,
}: PostDocumentRendererProps) {
  const { t } = useRootLoaderData();

  // Clamp 관련 states
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const [measuredBlockMeta, setMeasuredBlockMeta] = useState<
    Map<string, MeasuredBlockMeta>
  >(() => new Map());
  const handleExpand = debounce(() => {
    setExpanded(true);
  }, 100);

  // Clamp 계획 수립에 필요한 refs 및 memoized values
  const measureRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const mergedWeights = useMemo(
    () => mergeBlockWeights(clampBlockLineWeights),
    [clampBlockLineWeights],
  );

  // 문단 끝 빈 paragraph 제거
  const renderBlocks = useMemo(() => {
    if (!document?.blocks?.length) return [];
    return removeTrailingEmptyParagraph(document.blocks);
  }, [document]);

  // Clamp 활성화 여부
  const shouldClamp = clampEnabled && !expanded;

  // Clamp 계획 수립 및 측정
  useEffect(() => {
    if (!shouldClamp || renderBlocks.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReady(false);
      setMeasuredBlockMeta(new Map());
      return;
    }
    const next = new Map<string, MeasuredBlockMeta>();
    for (const block of renderBlocks) {
      const el = measureRefs.current[block.id];
      if (!el) continue;
      if (block.type === 'table') {
        const height = el.scrollHeight;
        next.set(block.id, {
          tableOverflowing:
            typeof clampTableMaxHeight === 'number' &&
            clampTableMaxHeight > 0 &&
            height > clampTableMaxHeight,
          textLines: Math.max(1, Math.ceil(height / clampBaseLinePx)),
        });
        continue;
      }
      if (!isTextClampableBlock(block)) continue;
      const rect = el.getBoundingClientRect();
      const height = rect.height;
      const lines = Math.max(1, Math.ceil(height / clampBaseLinePx));
      next.set(block.id, {
        textLines: lines,
      });
    }
    setMeasuredBlockMeta(next);
    setReady(true);
  }, [
    renderBlocks,
    shouldClamp,
    clampBaseLinePx,
    clampTableMaxHeight,
    filesById,
    imageMaxHeight,
  ]);

  // Clamp 계획 결과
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
      measuredBlockMeta,
      textLineLimit: clampTextLines,
      blockLineWeights: mergedWeights,
    });
  }, [renderBlocks, shouldClamp, measuredBlockMeta, clampTextLines, mergedWeights]);

  // Clamp 계획을 Map 형태로 변환하여 렌더링 시 빠르게 참조할 수 있도록 준비
  const planMap = useMemo(
    () =>
      new Map<string, ClampPlanItem>(
        clampResult.plan.map((item): [string, ClampPlanItem] => [item.blockId, item]),
      ),
    [clampResult.plan],
  );

  // 실제로 렌더링할 블록 결정
  const visibleBlocks = useMemo(() => {
    if (!shouldClamp || !ready) {
      return renderBlocks;
    }
    return renderBlocks.filter((block) => planMap.has(block.id));
  }, [renderBlocks, shouldClamp, ready, planMap]);

  if (renderBlocks.length === 0) return null;
  return (
    <div className={cn('relative w-full', className)}>
      <div className="flex flex-col gap-1">
        {visibleBlocks.map((block) => {
          const planItem = planMap.get(block.id);
          // Clamp이 적용되어야 하는 블록이면서 측정이 완료된 상태라면, 부분적으로 클램프 적용
          if (shouldClamp && ready && planItem?.mode === 'partial') {
            return (
              <div key={block.id} style={getLineClampStyle(planItem.clampLines!)}>
                <PostBlockRenderer
                  block={block}
                  filesById={filesById}
                  imageMaxHeight={imageMaxHeight}
                  clampEnabled
                  clampTableMaxHeight={clampTableMaxHeight}
                  onImageFullscreen={onImageFullscreen}
                />
              </div>
            );
          }
          // 그 외의 블록은 그대로 렌더링
          return (
            <PostBlockRenderer
              key={block.id}
              block={block}
              filesById={filesById}
              imageMaxHeight={imageMaxHeight}
              clampEnabled={shouldClamp}
              clampTableMaxHeight={clampTableMaxHeight}
              onImageFullscreen={onImageFullscreen}
            />
          );
        })}
      </div>

      {/* Clamp 확장 버튼 */}
      {clampEnabled && ready && clampResult.hasHidden && !expanded ? (
        <div>
          <Button
            variant="link"
            size="xs"
            className="px-0 text-[14px] text-brand"
            onClick={(e) => {
              e.stopPropagation();
              handleExpand();
            }}
          >
            {t.words.readMore}
          </Button>
        </div>
      ) : null}

      {/* Clamp 측정을 위한 invisible 영역 */}
      {shouldClamp ? (
        <div
          aria-hidden="true"
          className="pointer-events-none invisible absolute inset-0 -z-10 overflow-hidden"
        >
          <div className="space-y-1">
            {renderBlocks.map((block) => {
              if (!isTextClampableBlock(block) && block.type !== 'table') return null;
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
                    clampEnabled={false}
                    clampTableMaxHeight={clampTableMaxHeight}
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
