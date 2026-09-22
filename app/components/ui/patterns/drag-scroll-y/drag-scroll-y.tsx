import { type ReactNode, useEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';

import {
  ScrollArea,
  ScrollAreaContent,
  type ScrollAreaProps,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from '~/components/ui/primitives/scroll-area';
import { mergeStateClassName } from '~/components/utils/merge-state-class-name';
import { useUiTranslation } from '~/lib/i18n';

import { attachDragScrollY } from './drag-scroll-y-gesture';

export type DragScrollYProps = Omit<ScrollAreaProps, 'children'> & {
  children: ReactNode;
  /** Mouse dragging only. Touch, trackpad and keyboard scrolling remain native. */
  drag?: boolean;
  showEdgeFade?: boolean;
  scrollbar?: 'hidden' | 'scroll' | 'auto' | 'always';
  viewportLabel?: string;
  viewportClassName?: string;
  contentClassName?: string;
};

/** Constrain the root height (for example h-64 or h-full inside a bounded parent). */
export function DragScrollY({
  children,
  drag = true,
  showEdgeFade = true,
  scrollbar = 'hidden',
  viewportLabel,
  className,
  viewportClassName,
  contentClassName,
  ...rootProps
}: DragScrollYProps) {
  const ui = useUiTranslation();
  const viewportRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!drag || !viewportRef.current) return;
    return attachDragScrollY(viewportRef.current);
  }, [drag]);

  return (
    <ScrollArea
      {...rootProps}
      data-drag-scroll-y=""
      className={mergeStateClassName('min-h-0 min-w-0', className)}
    >
      <ScrollAreaViewport
        ref={viewportRef}
        role="region"
        aria-label={viewportLabel ?? ui('shared.scrollableArea_b8bb2')}
        fade={showEdgeFade ? 'vertical' : 'none'}
        style={{ overflowX: 'hidden', overflowY: 'auto' }}
        className={cn(
          'overscroll-y-contain scroll-auto',
          drag &&
            'data-dragging:cursor-grabbing data-has-overflow-y:cursor-grab data-has-overflow-y:select-none [&_[data-drag-scroll-ignore]]:select-text [&[data-dragging]_*]:cursor-grabbing',
          viewportClassName,
        )}
      >
        <ScrollAreaContent className={contentClassName} style={{ minWidth: 0 }}>
          {children}
        </ScrollAreaContent>
      </ScrollAreaViewport>
      {scrollbar !== 'hidden' && (
        <ScrollAreaScrollbar orientation="vertical" visibility={scrollbar}>
          <ScrollAreaThumb />
        </ScrollAreaScrollbar>
      )}
    </ScrollArea>
  );
}
