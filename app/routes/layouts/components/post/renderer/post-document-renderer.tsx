import { type CSSProperties, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, debounce } from '~/lib/utils';

import { PostPaywallBlock } from './components/post-paywall-block';
import { PostBlockRenderer } from './post-block-renderer';
import type { PostDocumentRendererProps } from './types/post-renderer.types';
import {
  buildClampPlan,
  buildEstimatedBlockMeta,
  type ClampPlanItem,
  getLineClampStyle,
  isTextClampableBlock,
  type MeasuredBlockMeta,
  mergeBlockWeights,
} from './utils/post-document-clamp';
import { normalizePostI18nLocale } from './utils/post-document-i18n';
import { removeTrailingEmptyParagraph } from './utils/post-remove-trailing-empty';
import { buildRenderUnits, flattenBlocksForClamp } from './utils/post-render-units';

const DEFAULT_TEXT_LINE_LIMIT = 5;
const DEFAULT_BASE_LINE_PX = 24;
const DEFAULT_CODE_CLAMP_MAX_HEIGHT = 240;

function getCodeLineCount(code?: string) {
  if (!code) return 1;
  return Math.max(1, code.split(/\r?\n/).length);
}

function isClampMeasureTarget(block: any) {
  return isTextClampableBlock(block) || block.type === 'table' || block.type === 'code';
}

export default function PostDocumentRenderer({
  document,
  i18nByBlockId,
  postLang,
  locale: localeOverride,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  imageMaxHeight,
  linkPreviewImageMaxHeight,
  onImageFullscreen,
  onRefreshFile,
  clampEnabled = false,
  clampTextLines = DEFAULT_TEXT_LINE_LIMIT,
  clampBaseLinePx = DEFAULT_BASE_LINE_PX,
  clampBlockLineWeights,
  clampTableMaxHeight,
  clampCodeMaxHeight = DEFAULT_CODE_CLAMP_MAX_HEIGHT,
  clampLoadingPulse = false,
  showExpand = true,
  userPostsType = 'link',
  headingSize = 'normal',
  className,
  paidPreviewClassName,
}: PostDocumentRendererProps) {
  const { t } = useRootLoaderData();
  const [lang] = useLanguage();
  const i18nLocale = useMemo(
    () => localeOverride ?? normalizePostI18nLocale(lang),
    [localeOverride, lang],
  );

  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const [measuredBlockMeta, setMeasuredBlockMeta] = useState<
    Map<string, MeasuredBlockMeta>
  >(() => new Map());

  const clampPulseResetKey =
    clampLoadingPulse && clampEnabled && !expanded ? document : null;
  const [prevClampPulseResetKey, setPrevClampPulseResetKey] =
    useState(clampPulseResetKey);
  if (clampPulseResetKey !== prevClampPulseResetKey) {
    setPrevClampPulseResetKey(clampPulseResetKey);
    setReady(false);
  }

  const handleExpand = debounce(() => {
    setExpanded(true);
  }, 100);

  const measureRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const mergedWeights = useMemo(
    () => mergeBlockWeights(clampBlockLineWeights),
    [clampBlockLineWeights],
  );

  const renderUnits = useMemo(() => {
    if (!document?.blocks?.length) return [];
    const units = buildRenderUnits({
      document,
      paywallsByKey,
    });
    return units.map((unit) => {
      if (unit.kind === 'block') {
        return unit;
      }
      return {
        ...unit,
        children: removeTrailingEmptyParagraph(unit.children),
      };
    });
  }, [document, paywallsByKey]);

  const clampBlocks = useMemo(() => {
    const flattened = flattenBlocksForClamp(renderUnits);
    return removeTrailingEmptyParagraph(flattened);
  }, [renderUnits]);

  const shouldClamp = clampEnabled && !expanded;
  const showClampLoadingPulse = clampLoadingPulse && shouldClamp && !ready;
  const showVisibleContent = !showClampLoadingPulse;
  const estimatedClampHeightPx = clampTextLines * clampBaseLinePx;

  useLayoutEffect(() => {
    if (!shouldClamp || clampBlocks.length === 0) {
      flushSync(() => {
        setReady(false);
        setMeasuredBlockMeta(new Map());
      });
      return;
    }
    const next = new Map<string, MeasuredBlockMeta>();
    for (const block of clampBlocks) {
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
      if (block.type === 'code') {
        const height = el.scrollHeight;
        next.set(block.id, {
          codeOverflowing:
            typeof clampCodeMaxHeight === 'number' &&
            clampCodeMaxHeight > 0 &&
            height > clampCodeMaxHeight,
          textLines: getCodeLineCount(block.code),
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
    flushSync(() => {
      setMeasuredBlockMeta(next);
      setReady(true);
    });
  }, [
    clampBlocks,
    shouldClamp,
    clampBaseLinePx,
    clampTableMaxHeight,
    clampCodeMaxHeight,
    filesById,
    codeHtmlsById,
    paywallsByKey,
    imageMaxHeight,
    i18nByBlockId,
    i18nLocale,
  ]);

  const clampResult = useMemo(() => {
    if (clampBlocks.length === 0) {
      return {
        plan: [] as ClampPlanItem[],
        hasHidden: false,
      };
    }
    if (!shouldClamp) {
      return {
        plan: clampBlocks.map((block) => ({
          blockId: block.id,
          mode: 'full' as const,
        })),
        hasHidden: false,
      };
    }
    const metaForPlan = ready
      ? measuredBlockMeta
      : buildEstimatedBlockMeta(clampBlocks, mergedWeights);
    return buildClampPlan({
      blocks: clampBlocks,
      measuredBlockMeta: metaForPlan,
      textLineLimit: clampTextLines,
      blockLineWeights: mergedWeights,
    });
  }, [clampBlocks, shouldClamp, ready, measuredBlockMeta, clampTextLines, mergedWeights]);

  const planMap = useMemo(
    () =>
      new Map<string, ClampPlanItem>(
        clampResult.plan.map((item): [string, ClampPlanItem] => [item.blockId, item]),
      ),
    [clampResult.plan],
  );

  const visibleUnits = useMemo(() => {
    if (!shouldClamp) {
      return renderUnits;
    }
    return renderUnits.filter((unit) => {
      if (unit.kind === 'block') {
        return planMap.has(unit.block.id);
      }
      return unit.children.some((child) => planMap.has(child.id));
    });
  }, [renderUnits, shouldClamp, planMap]);

  if (renderUnits.length === 0) return null;

  const firstDocumentBlockId = document?.blocks?.[0]?.id;

  const renderSingleBlock = (block: any) => {
    const isFirstDocumentBlock = block.id === firstDocumentBlockId;
    const planItem = planMap.get(block.id);
    if (shouldClamp && planItem?.mode === 'partial' && isTextClampableBlock(block)) {
      return (
        <div key={block.id} style={getLineClampStyle(planItem.clampLines!)}>
          <PostBlockRenderer
            block={block}
            filesById={filesById}
            codeHtmlsById={codeHtmlsById}
            paywallsByKey={paywallsByKey}
            lockedPaywallsByKey={lockedPaywallsByKey}
            imageMaxHeight={imageMaxHeight}
            linkPreviewImageMaxHeight={linkPreviewImageMaxHeight}
            clampEnabled
            clampTableMaxHeight={clampTableMaxHeight}
            clampCodeMaxHeight={clampCodeMaxHeight}
            onImageFullscreen={onImageFullscreen}
            onRefreshFile={onRefreshFile}
            className={className}
            paidPreviewClassName={paidPreviewClassName}
            i18nByBlockId={i18nByBlockId}
            i18nLocale={i18nLocale}
            postLang={postLang}
            userPostsType={userPostsType}
            isFirstDocumentBlock={isFirstDocumentBlock}
            headingSize={headingSize}
          />
        </div>
      );
    }

    return (
      <PostBlockRenderer
        key={block.id}
        block={block}
        filesById={filesById}
        codeHtmlsById={codeHtmlsById}
        paywallsByKey={paywallsByKey}
        lockedPaywallsByKey={lockedPaywallsByKey}
        imageMaxHeight={imageMaxHeight}
        linkPreviewImageMaxHeight={linkPreviewImageMaxHeight}
        clampEnabled={shouldClamp}
        clampTableMaxHeight={clampTableMaxHeight}
        clampCodeMaxHeight={clampCodeMaxHeight}
        onImageFullscreen={onImageFullscreen}
        onRefreshFile={onRefreshFile}
        className={className}
        paidPreviewClassName={paidPreviewClassName}
        i18nByBlockId={i18nByBlockId}
        i18nLocale={i18nLocale}
        postLang={postLang}
        userPostsType={userPostsType}
        isFirstDocumentBlock={isFirstDocumentBlock}
        headingSize={headingSize}
      />
    );
  };

  return (
    <div
      className={cn(
        'relative w-full',
        showClampLoadingPulse && 'min-h-(--clamp-pulse-min-h)',
        className,
      )}
      style={
        showClampLoadingPulse
          ? ({ '--clamp-pulse-min-h': `${estimatedClampHeightPx}px` } as CSSProperties)
          : undefined
      }
      aria-busy={showClampLoadingPulse || undefined}
    >
      {showClampLoadingPulse ? (
        <Skeleton className="absolute inset-0 rounded-md" aria-hidden="true" />
      ) : null}

      {showVisibleContent ? (
        <>
          <div className="flex flex-col gap-1">
            {visibleUnits.map((unit) => {
              if (unit.kind === 'block') {
                return renderSingleBlock(unit.block);
              }
              const visibleChildren = !shouldClamp
                ? unit.children
                : unit.children.filter((child) => planMap.has(child.id));

              if (visibleChildren.length === 0) return null;
              return (
                <PostPaywallBlock
                  key={unit.id}
                  paywallBlock={unit.paywallBlock}
                  paywall={unit.paywall}
                  lockedPaywall={lockedPaywallsByKey?.[unit.paywallBlock.key]}
                  filesById={filesById}
                  hoverPreview={!shouldClamp}
                  className={className}
                  paidPreviewClassName={paidPreviewClassName}
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    {visibleChildren.map((child) => renderSingleBlock(child))}
                  </div>
                </PostPaywallBlock>
              );
            })}
          </div>

          {showExpand && clampEnabled && ready && clampResult.hasHidden && !expanded ? (
            <div>
              <Button
                variant="link"
                size="xs"
                className="px-0 text-[14px] text-brand"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  handleExpand();
                }}
              >
                {t.words.readMore}
              </Button>
            </div>
          ) : null}
        </>
      ) : null}

      {shouldClamp ? (
        <div
          aria-hidden="true"
          className="pointer-events-none invisible absolute inset-0 -z-10 overflow-hidden"
        >
          <div className="space-y-1">
            {renderUnits.map((unit) => {
              if (unit.kind === 'block') {
                if (!isClampMeasureTarget(unit.block)) return null;
                return (
                  <div
                    key={`measure-${unit.block.id}`}
                    ref={(node) => {
                      measureRefs.current[unit.block.id] = node;
                    }}
                  >
                    <PostBlockRenderer
                      block={unit.block}
                      filesById={filesById}
                      codeHtmlsById={codeHtmlsById}
                      paywallsByKey={paywallsByKey}
                      lockedPaywallsByKey={lockedPaywallsByKey}
                      imageMaxHeight={imageMaxHeight}
                      linkPreviewImageMaxHeight={linkPreviewImageMaxHeight}
                      clampEnabled={false}
                      clampTableMaxHeight={clampTableMaxHeight}
                      clampCodeMaxHeight={clampCodeMaxHeight}
                      onImageFullscreen={onImageFullscreen}
                      onRefreshFile={onRefreshFile}
                      className={className}
                      paidPreviewClassName={paidPreviewClassName}
                      i18nByBlockId={i18nByBlockId}
                      i18nLocale={i18nLocale}
                      postLang={postLang}
                      userPostsType={userPostsType}
                      headingSize={headingSize}
                    />
                  </div>
                );
              }

              const measurableChildren = unit.children.filter((child) =>
                isClampMeasureTarget(child),
              );
              if (measurableChildren.length === 0) return null;

              return (
                <PostPaywallBlock
                  key={`measure-paywall-${unit.id}`}
                  paywallBlock={unit.paywallBlock}
                  paywall={unit.paywall}
                  lockedPaywall={lockedPaywallsByKey?.[unit.paywallBlock.key]}
                  filesById={filesById}
                  hoverPreview={false}
                  className={className}
                  paidPreviewClassName={paidPreviewClassName}
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    {measurableChildren.map((child) => (
                      <div
                        key={`measure-${child.id}`}
                        ref={(node) => {
                          measureRefs.current[child.id] = node;
                        }}
                      >
                        <PostBlockRenderer
                          block={child}
                          filesById={filesById}
                          codeHtmlsById={codeHtmlsById}
                          paywallsByKey={paywallsByKey}
                          lockedPaywallsByKey={lockedPaywallsByKey}
                          imageMaxHeight={imageMaxHeight}
                          linkPreviewImageMaxHeight={linkPreviewImageMaxHeight}
                          clampEnabled={false}
                          clampTableMaxHeight={clampTableMaxHeight}
                          clampCodeMaxHeight={clampCodeMaxHeight}
                          onImageFullscreen={onImageFullscreen}
                          onRefreshFile={onRefreshFile}
                          className={className}
                          paidPreviewClassName={paidPreviewClassName}
                          i18nByBlockId={i18nByBlockId}
                          i18nLocale={i18nLocale}
                          postLang={postLang}
                          userPostsType={userPostsType}
                          headingSize={headingSize}
                        />
                      </div>
                    ))}
                  </div>
                </PostPaywallBlock>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
