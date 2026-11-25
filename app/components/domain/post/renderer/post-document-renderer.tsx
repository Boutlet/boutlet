import { useEffect, useId, useMemo } from 'react';

import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { PostContentLanguageContext } from './components/post-content-language-context';
import { PostPaywallBoundary } from './components/post-paywall-boundary';
import { usePostDocumentClamp } from './hooks/use-post-document-clamp';
import { usePostSocialPreview } from './hooks/use-post-social-preview';
import { PostBlockRenderer } from './post-block-renderer';
import { postDocumentVariants } from './post-renderer.variants';
import type {
  PostDocumentRendererProps,
  PostRenderOptions,
} from './types/post-renderer.types';
import {
  CLAMP_BASE_LINE_PX,
  getLineClampStyle,
  resolveClampOptions,
} from './utils/post-document-clamp';
import {
  buildRenderBlockI18nMaps,
  buildRenderUnits,
  flattenBlocksForClamp,
} from './utils/post-render-units';

export function PostDocumentRenderer({
  document,
  assets,
  media,
  translation,
  presentation,
  paywall,
  clamp = false,
  className,
  bodyRef,
  wrapBlock,
  onContentStateChange,
}: PostDocumentRendererProps) {
  const ui = useUiTranslation();
  const contentId = useId();
  const units = useMemo(
    () => buildRenderUnits({ document, paywallsByKey: paywall?.byKey }),
    [document, paywall?.byKey],
  );
  const blocks = useMemo(() => flattenBlocksForClamp(units), [units]);
  const blockI18nMaps = useMemo(
    () => buildRenderBlockI18nMaps(units, translation?.byBlockId),
    [units, translation?.byBlockId],
  );
  const blockTranslation = (block: PostBlock) => ({
    ...translation,
    byBlockId: blockI18nMaps.get(block),
  });
  // Block IDs identify the document; updating a translation or URL does not collapse it.
  const documentKey = document.blocks
    .map((block) => `${block.type}:${block.id}`)
    .join('|');
  const {
    shouldClamp,
    expanded,
    expand,
    ready,
    planMap,
    hasHidden,
    measurementBlocks,
    registerMeasurement,
    containerRef,
  } = usePostDocumentClamp({ blocks, options: clamp, documentKey });
  const canExpand = !!clamp && clamp.showExpand !== false;
  const socialPreviewEnabled =
    presentation?.variant === 'feed' && shouldClamp && canExpand;
  const socialPreviews = usePostSocialPreview({
    blocks,
    documentKey,
    planMap: shouldClamp ? planMap : undefined,
    track: presentation?.variant === 'feed',
    linkPreviewsById: assets?.linkPreviewsById,
  });
  const reserveExpandSlot = socialPreviewEnabled && socialPreviews.hasSocial;
  const options: PostRenderOptions = {
    assets,
    media,
    translation,
    presentation,
    paywall,
  };
  const firstBlockId = blocks[0]?.id;
  const isVisible = (block: PostBlock) =>
    !shouldClamp || planMap.get(block.id)?.mode !== 'hidden';

  function renderBlock(block: PostBlock) {
    const plan = shouldClamp ? planMap.get(block.id) : undefined;
    if (plan?.mode === 'hidden') return null;

    const content = (
      <PostBlockRenderer
        {...options}
        translation={blockTranslation(block)}
        block={block}
        isFirstDocumentBlock={block.id === firstBlockId}
        clip={plan?.mode === 'height' ? { maxHeight: plan.maxHeight } : undefined}
        socialPreview={socialPreviewEnabled ? { onExpand: expand } : undefined}
        onSocialPreviewStateChange={socialPreviews.callbacks.get(block.id)}
      />
    );
    return (
      <div
        key={block.id}
        data-slot="post-block"
        data-post-block-id={block.id}
        onFocusCapture={
          plan?.mode === 'lines' || plan?.mode === 'height'
            ? (event) => {
                if (event.target.matches(':focus-visible')) expand();
              }
            : undefined
        }
        style={plan?.mode === 'lines' ? getLineClampStyle(plan.lines) : undefined}
      >
        {wrapBlock ? wrapBlock(block, content) : content}
      </div>
    );
  }

  const contentReady = ready && !socialPreviews.pending && units.length > 0;
  const truncated =
    socialPreviews.pending || (shouldClamp && (hasHidden || socialPreviews.truncated));
  const showExpand =
    canExpand && shouldClamp && ready && (hasHidden || socialPreviews.truncated);
  useEffect(() => {
    onContentStateChange?.({ ready: contentReady, truncated, expanded });
  }, [contentReady, truncated, expanded, onContentStateChange]);

  if (units.length === 0) return null;
  const measuring = shouldClamp && !ready;

  return (
    <PostContentLanguageContext.Provider value={translation}>
      <div
        ref={containerRef}
        data-slot="post-document"
        data-expanded={expanded || undefined}
        className={postDocumentVariants({ variant: presentation?.variant, className })}
        aria-busy={measuring || socialPreviews.pending || undefined}
      >
        <div
          ref={bodyRef}
          id={contentId}
          className="flex min-w-0 flex-col gap-1"
          style={
            measuring
              ? {
                  maxHeight: resolveClampOptions(clamp).lines * CLAMP_BASE_LINE_PX,
                  overflow: 'hidden',
                }
              : undefined
          }
        >
          {units.map((unit) => {
            if (unit.kind === 'block') return renderBlock(unit.block);
            const children = unit.children.filter(isVisible);
            if (!children.length) return null;

            return (
              <PostPaywallBoundary
                key={unit.id}
                paywallBlock={unit.paywallBlock}
                paywall={unit.paywall}
                lockedPaywall={paywall?.lockedByKey?.[unit.paywallBlock.key]}
                filesById={assets?.filesById}
                presentation={presentation?.variant ?? 'article'}
                hoverPreview={!shouldClamp}
                paidPreviewClassName={paywall?.previewClassName}
              >
                <div className="flex min-w-0 flex-col gap-1">
                  {children.map(renderBlock)}
                </div>
              </PostPaywallBoundary>
            );
          })}
        </div>

        {(showExpand || reserveExpandSlot) && (
          <div
            data-slot="post-expand-controls"
            aria-hidden={!showExpand || undefined}
            inert={!showExpand || undefined}
            className={!showExpand ? 'invisible' : undefined}
          >
            <Button
              appearance="ghost"
              tone="brand"
              size="sm"
              className="mt-1 -ml-3"
              tabIndex={showExpand ? undefined : -1}
              aria-expanded={false}
              aria-controls={contentId}
              onClick={(event) => {
                event.stopPropagation();
                event.preventDefault();
                expand();
              }}
            >
              {ui('posts.readMore_5eec8')}
            </Button>
          </div>
        )}

        {shouldClamp && measurementBlocks.length > 0 && (
          <div
            aria-hidden="true"
            inert
            data-slot="post-measurements"
            // Measure at the document width without adding invisible scrollable overflow.
            className="pointer-events-none invisible absolute inset-x-0 top-0 -z-10 h-0 overflow-hidden"
          >
            <div className="flex min-w-0 flex-col gap-1">
              {measurementBlocks.map((block) => (
                <div key={block.id} ref={(node) => registerMeasurement(block.id, node)}>
                  <PostBlockRenderer
                    assets={assets}
                    translation={blockTranslation(block)}
                    presentation={presentation}
                    block={block}
                    isFirstDocumentBlock={block.id === firstBlockId}
                    measurement
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PostContentLanguageContext.Provider>
  );
}

export default PostDocumentRenderer;
