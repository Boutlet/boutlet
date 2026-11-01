import { type Range, useVirtualizer, type Virtualizer } from '@tanstack/react-virtual';
import {
  type CSSProperties,
  memo,
  type ReactNode,
  type Ref,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  getMasonryFallbackTemplate,
  getMasonryLayout,
  getMasonryLoadBoundaryOffset,
  getMasonryScrollMargin,
} from './layout';
import { masonryMeasurements } from './measurement-cache';
import { getMountedMasonryIndexes } from './range';
import { MasonryScrollAnchor, scrollMasonryTo } from './scroll-policy';
import { VirtualItemRetentionBoundary } from './use-virtual-item-retention';

export type VirtualMasonryHandle = {
  /** Absolute offset in the supplied scroll element, even for an unmounted item. */
  getItemOffset: (id: string) => number | null;
  /** Earliest nonempty lane end in scrollport coordinates, or null before layout. */
  getLoadBoundaryOffset: () => number | null;
  subscribe: (listener: () => void) => () => void;
  /** History restoration owns its saved anchor until settling or user input. */
  setScrollRestorationActive: (active: boolean) => void;
};

export type VirtualMasonryProps<T> = {
  items: readonly T[];
  getItemKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => ReactNode;
  scrollElement: HTMLElement | null;
  /** Undefined selects responsive masonry; 1 selects a single vertical list. */
  columns?: number;
  minColumnWidth?: number;
  maxColumns?: number;
  gap?: number;
  estimateSize?: number | ((item: T, index: number, columnWidth?: number) => number);
  overscan?: number;
  /** Optional DOM warm-up horizon, bounded independently of data prefetching. */
  preloadViewportMultiplier?: number;
  /** Bound rich card mounting before measurement, including warm-cache returns. */
  initialItemCount?: number;
  /** Include data/auth scope and view in this key. Measured heights live in memory. */
  cacheKey?: string;
  containerRef?: Ref<HTMLDivElement>;
  virtualizerRef?: Ref<VirtualMasonryHandle>;
  className?: string;
  'aria-label'?: string;
};

type Geometry = { width: number; scrollMargin: number };

/** Vertical, variable-height lanes in an existing scrollport; data fetching stays outside. */
export function VirtualMasonry<T>({
  items,
  getItemKey,
  renderItem,
  scrollElement,
  columns,
  minColumnWidth = 300,
  maxColumns = 3,
  gap = 16,
  estimateSize = 450,
  overscan = 4,
  preloadViewportMultiplier,
  initialItemCount = 20,
  cacheKey,
  containerRef,
  virtualizerRef,
  className,
  'aria-label': ariaLabel,
}: VirtualMasonryProps<T>) {
  const elementRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<Pick<
    VirtualMasonryHandle,
    'getItemOffset' | 'getLoadBoundaryOffset'
  > | null>(null);
  const listeners = useRef(new Set<() => void>());
  const restorationActive = useRef(false);
  const [geometry, setGeometry] = useState<Geometry | null>(null);

  const notify = useCallback(() => {
    for (const listener of listeners.current) listener();
  }, []);
  useImperativeHandle(containerRef, () => elementRef.current!, []);
  useImperativeHandle(
    virtualizerRef,
    () => ({
      getItemOffset: (id) => innerRef.current?.getItemOffset(id) ?? null,
      getLoadBoundaryOffset: () => innerRef.current?.getLoadBoundaryOffset() ?? null,
      subscribe(listener) {
        listeners.current.add(listener);
        return () => {
          listeners.current.delete(listener);
        };
      },
      setScrollRestorationActive(active) {
        restorationActive.current = active;
      },
    }),
    [],
  );

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element || !scrollElement) return;
    let frame = 0;
    const readGeometry = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const next = {
        width: rect.width,
        scrollMargin: getMasonryScrollMargin({
          containerTop: rect.top,
          scrollTop: scrollElement.scrollTop,
          scrollElementTop: scrollElement.getBoundingClientRect().top,
          scrollElementBorderTop: scrollElement.clientTop,
        }),
      };
      setGeometry((previous) =>
        previous &&
        // Fractional scrollbars / display scaling can wobble subpixel widths.
        // Retain geometry only within half a CSS pixel and the same lane count.
        Math.abs(previous.width - next.width) < 0.5 &&
        getMasonryLayout({
          width: previous.width,
          columns,
          minColumnWidth,
          maxColumns,
          gap,
        }).columns ===
          getMasonryLayout({
            width: next.width,
            columns,
            minColumnWidth,
            maxColumns,
            gap,
          }).columns &&
        Math.abs(previous.scrollMargin - next.scrollMargin) < 0.5
          ? previous
          : next,
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(readGeometry);
    };
    readGeometry();
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(element);
    observer?.observe(scrollElement);
    if (element.parentElement) observer?.observe(element.parentElement);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [scrollElement, columns, minColumnWidth, maxColumns, gap]);

  const layout = getMasonryLayout({
    width: geometry?.width ?? 0,
    columns,
    minColumnWidth,
    maxColumns,
    gap,
  });
  const measured = Boolean(scrollElement && geometry && geometry.width > 0);
  const fallbackCount = Number.isFinite(initialItemCount)
    ? Math.max(1, Math.floor(initialItemCount))
    : 20;
  // Width changes invalidate heights even if the lane count remains unchanged.
  const signature = JSON.stringify([
    cacheKey,
    layout.columns,
    Math.round(layout.columnWidth * 10) / 10,
    layout.gap,
  ]);

  return (
    <div
      ref={elementRef}
      className={className}
      role="list"
      aria-label={ariaLabel}
      data-virtual-masonry=""
      data-columns={measured ? layout.columns : undefined}
      style={{ minWidth: 0, overflowAnchor: 'none' }}
    >
      {measured ? (
        <MeasuredMasonry
          key={signature}
          items={items}
          getItemKey={getItemKey}
          renderItem={renderItem}
          scrollElement={scrollElement!}
          layout={layout}
          scrollMargin={geometry!.scrollMargin}
          estimateSize={estimateSize}
          overscan={overscan}
          preloadViewportMultiplier={preloadViewportMultiplier}
          cacheKey={cacheKey ? signature : undefined}
          handleRef={innerRef}
          notify={notify}
          restorationActive={restorationActive}
        />
      ) : (
        // Server and initial hydration use the same readable DOM without guessing
        // viewport dimensions. Virtual positioning starts only after measurement.
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: getMasonryFallbackTemplate({
              columns,
              minColumnWidth,
              maxColumns,
              gap,
            }),
            alignItems: 'start',
            gap: layout.gap,
          }}
        >
          {items.slice(0, fallbackCount).map((item, index) => (
            <div
              key={getItemKey(item, index)}
              role="listitem"
              data-list-item-id={getItemKey(item, index)}
              aria-posinset={index + 1}
              aria-setsize={items.length}
              style={{ minWidth: 0 }}
            >
              <MasonryItemContent item={item} index={index} renderItem={renderItem} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type MeasuredProps<T> = Pick<
  VirtualMasonryProps<T>,
  | 'items'
  | 'getItemKey'
  | 'renderItem'
  | 'estimateSize'
  | 'overscan'
  | 'preloadViewportMultiplier'
  | 'cacheKey'
> & {
  scrollElement: HTMLElement;
  layout: ReturnType<typeof getMasonryLayout>;
  scrollMargin: number;
  handleRef: Ref<Pick<VirtualMasonryHandle, 'getItemOffset' | 'getLoadBoundaryOffset'>>;
  notify: () => void;
  restorationActive: { current: boolean };
};

function MeasuredMasonry<T>({
  items,
  getItemKey,
  renderItem,
  scrollElement,
  layout,
  scrollMargin,
  estimateSize,
  overscan,
  preloadViewportMultiplier,
  cacheKey,
  handleRef,
  notify,
  restorationActive,
}: MeasuredProps<T>) {
  'use no memo'; // TanStack Virtual exposes mutable instance measurements.

  const [initialMeasurements] = useState(() =>
    cacheKey ? masonryMeasurements.get(cacheKey) : undefined,
  );
  const [scrollAnchor] = useState(() => new MasonryScrollAnchor());
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const instanceRef = useRef<Virtualizer<HTMLElement, HTMLDivElement> | null>(null);
  const [retainedItems, setRetainedItems] = useState<ReadonlyMap<string, number>>(
    () => new Map(),
  );
  const retainItem = useCallback((key: string) => {
    setRetainedItems((previous) => {
      const next = new Map(previous);
      next.set(key, (next.get(key) ?? 0) + 1);
      return next;
    });
    return () => {
      setRetainedItems((previous) => {
        const count = previous.get(key);
        if (count === undefined) return previous;
        const next = new Map(previous);
        if (count === 1) next.delete(key);
        else next.set(key, count - 1);
        return next;
      });
    };
  }, []);
  const indices = useMemo(
    () => new Map(items.map((item, index) => [getItemKey(item, index), index])),
    [getItemKey, items],
  );
  const keyAt = useCallback(
    (index: number) => getItemKey(items[index], index),
    [getItemKey, items],
  );
  const estimate = useCallback(
    (index: number) => {
      const height =
        typeof estimateSize === 'function'
          ? estimateSize(items[index], index, layout.columnWidth)
          : estimateSize;
      return Number.isFinite(height) && height! > 0 ? height! : 450;
    },
    [estimateSize, items, layout.columnWidth],
  );
  const rangeExtractor = useCallback(
    (range: Range) => {
      const instance = instanceRef.current;
      return getMountedMasonryIndexes(
        range,
        indices,
        retainedItems.keys(),
        focusedKey,
        instance && preloadViewportMultiplier
          ? {
              measurements: instance.measurementsCache,
              scrollOffset: instance.scrollOffset ?? scrollElement.scrollTop,
              viewportHeight: instance.scrollRect?.height ?? scrollElement.clientHeight,
              viewportMultiplier: preloadViewportMultiplier,
              maxExtraItems: scrollElement.clientWidth < 768 ? 12 : 24,
              restoring: restorationActive.current,
            }
          : undefined,
      );
    },
    [
      focusedKey,
      indices,
      preloadViewportMultiplier,
      retainedItems,
      restorationActive,
      scrollElement,
    ],
  );
  // This component opts out of compilation and reads the mutable measurements on every render.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer<HTMLElement, HTMLDivElement>({
    count: items.length,
    getScrollElement: () => scrollElement,
    getItemKey: keyAt,
    estimateSize: estimate,
    lanes: layout.columns,
    // Lock lanes even when the first measured height equals its estimate.
    // Measured assignment can move newly visible cards between columns.
    laneAssignmentMode: 'estimate',
    gap: layout.gap,
    overscan,
    scrollMargin,
    initialOffset: () => scrollElement.scrollTop,
    initialRect: { width: scrollElement.clientWidth, height: scrollElement.clientHeight },
    initialMeasurementsCache: initialMeasurements,
    rangeExtractor,
    useAnimationFrameWithResizeObserver: false,
    scrollToFn: (offset, options, instance) => {
      if (options.adjustments) scrollAnchor.expectScroll(offset + options.adjustments);
      scrollMasonryTo(instance.scrollElement, offset, options);
    },
  });
  instanceRef.current = virtualizer;
  virtualizer.shouldAdjustScrollPositionOnItemSizeChange =
    layout.columns > 1
      ? (item, _delta, instance) =>
          !restorationActive.current &&
          scrollAnchor.shouldAdjust(
            item,
            instance.getVirtualItems(),
            instance.scrollOffset ?? scrollElement.scrollTop,
            instance.scrollRect?.height ?? scrollElement.clientHeight,
          )
      : (item, _delta, instance) => {
          if (restorationActive.current) return false;
          // Preserve core's one-column correction policy, with live restoration ownership.
          const offset = (instance.scrollOffset ?? 0) + instance.scrollAdjustments;
          return !instance.itemSizeCache.has(item.key)
            ? item.start < offset
            : item.start + (instance.itemSizeCache.get(item.key) ?? item.size) <=
                offset && instance.scrollDirection !== 'backward';
        };
  const virtualItems = virtualizer.getVirtualItems();
  const height = virtualizer.getTotalSize();
  const measurements = virtualizer.measurementsCache;
  // TanStack replaces its full geometry when sizes/items change. Scroll-only
  // range updates reuse it, so preloading adds no repeated tail scans or DOM reads.
  const loadBoundaryOffset = useMemo(
    () => getMasonryLoadBoundaryOffset(measurements, layout.columns),
    [measurements, layout.columns],
  );

  useLayoutEffect(() => {
    const onScroll = () => scrollAnchor.onScroll(scrollElement.scrollTop);
    const onInput = () => scrollAnchor.reset();
    const onKey = (event: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(
          event.key,
        )
      )
        onInput();
    };
    scrollElement.addEventListener('scroll', onScroll, { passive: true });
    for (const name of ['wheel', 'touchstart', 'pointerdown'] as const)
      scrollElement.addEventListener(name, onInput, { passive: true, capture: true });
    scrollElement.ownerDocument.addEventListener('keydown', onKey, true);
    return () => {
      scrollElement.removeEventListener('scroll', onScroll);
      for (const name of ['wheel', 'touchstart', 'pointerdown'] as const)
        scrollElement.removeEventListener(name, onInput, true);
      scrollElement.ownerDocument.removeEventListener('keydown', onKey, true);
    };
  }, [scrollAnchor, scrollElement]);

  useImperativeHandle(
    handleRef,
    () => ({
      getItemOffset(id) {
        const index = indices.get(id);
        if (index === undefined) return null;
        virtualizer.getTotalSize();
        return virtualizer.measurementsCache[index]?.start ?? null;
      },
      getLoadBoundaryOffset: () => loadBoundaryOffset,
    }),
    [indices, virtualizer, loadBoundaryOffset],
  );

  useLayoutEffect(() => {
    notify();
  });
  useLayoutEffect(
    () => () => {
      if (cacheKey) masonryMeasurements.set(cacheKey, virtualizer.takeSnapshot());
    },
    [cacheKey, virtualizer],
  );

  return (
    <div
      data-virtual-masonry-spacer=""
      style={{ height, width: '100%', position: 'relative' }}
      onFocusCapture={(event) => {
        const item = (event.target as HTMLElement).closest<HTMLElement>(
          '[data-list-item-id]',
        );
        setFocusedKey(item?.dataset.listItemId ?? null);
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setFocusedKey(null);
      }}
    >
      {virtualItems.map((virtualItem) => {
        const style: CSSProperties = {
          position: 'absolute',
          top: 0,
          left: virtualItem.lane * (layout.columnWidth + layout.gap),
          width: layout.columnWidth,
          minWidth: 0,
          display: 'flow-root',
          transform: `translateY(${virtualItem.start - scrollMargin}px)`,
        };
        return (
          <div
            key={virtualItem.key}
            ref={virtualizer.measureElement}
            data-index={virtualItem.index}
            data-list-item-id={virtualItem.key}
            role="listitem"
            aria-posinset={virtualItem.index + 1}
            aria-setsize={items.length}
            style={style}
          >
            <VirtualItemRetentionBoundary
              itemKey={keyAt(virtualItem.index)}
              retainItem={retainItem}
            >
              <MasonryItemContent
                item={items[virtualItem.index]}
                index={virtualItem.index}
                renderItem={renderItem}
              />
            </VirtualItemRetentionBoundary>
          </div>
        );
      })}
    </div>
  );
}

// Scroll range changes update row positions without rerendering unchanged rich content.
const MasonryItemContent = memo(function MasonryItemContent<T>({
  item,
  index,
  renderItem,
}: {
  item: T;
  index: number;
  renderItem: (item: T, index: number) => ReactNode;
}) {
  return renderItem(item, index);
}) as <T>(props: {
  item: T;
  index: number;
  renderItem: (item: T, index: number) => ReactNode;
}) => ReactNode;
