import useEmblaCarousel, { type UseEmblaCarouselType } from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Children,
  createContext,
  type HTMLAttributes,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { cn } from 'tailwind-variants';

import { useUiTranslation } from '~/lib/i18n';

import { Button, type ButtonProps } from '../button';
import { edgeAlignedOffset } from './carousel-alignment';

export type CarouselState = {
  index: number;
  count: number;
  /** Empty during SSR; updated whenever Embla's visible slides change. */
  visibleIndexes: readonly number[];
  goTo: (index: number) => void;
};

type CarouselContextValue = CarouselState & {
  viewportRef: UseEmblaCarouselType[0];
  setCount: (count: number) => void;
  navigationVisibility: 'hover' | 'always' | 'responsive';
};

const CarouselContext = createContext<CarouselContextValue | null>(null);

function useCarousel() {
  const context = useContext(CarouselContext);
  if (!context) throw new Error('Carousel components must be used inside Carousel.');
  return context;
}

/** Read selection and actual visible slides from any child of Carousel. */
export function useCarouselState(): CarouselState {
  const { index, count, visibleIndexes, goTo } = useCarousel();
  return { index, count, visibleIndexes, goTo };
}

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}

const reducedMotionSnapshot = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const reducedMotionServerSnapshot = () => false;

export type CarouselProps = Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> & {
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  /** Supply the count when known so controls and slide labels are complete during SSR. */
  count?: number;
  draggable?: boolean;
  label?: string;
  /** Responsive hides mobile arrows, shows them on tablet, and uses hover/focus on desktop. */
  navigationVisibility?: 'hover' | 'always' | 'responsive';
  /** Center/end alignment supports slides narrower than the viewport. */
  align?: 'start' | 'center' | 'end';
  /** Align the first/last slides to the edges, with bounded center snaps in between. */
  edgeAligned?: boolean;
  /** Use false to keep a separate snap for each slide, including the first/last. */
  containScroll?: 'trimSnaps' | 'keepSnaps' | false;
};

export function Carousel({
  index: controlledIndex,
  defaultIndex = 0,
  onIndexChange,
  count: providedCount,
  draggable = true,
  navigationVisibility = 'hover',
  align = 'start',
  edgeAligned = false,
  containScroll = 'trimSnaps',
  label,
  className,
  children,
  onKeyDown,
  ...props
}: CarouselProps) {
  const ui = useUiTranslation();
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    reducedMotionSnapshot,
    reducedMotionServerSnapshot,
  );
  const [localIndex, setLocalIndex] = useState(defaultIndex);
  const [measuredCount, setMeasuredCount] = useState(0);
  const [visibleIndexes, setVisibleIndexes] = useState<number[]>([]);
  const count = providedCount ?? measuredCount;
  const requestedIndex = controlledIndex ?? localIndex;
  const index = Math.max(0, Math.min(requestedIndex, Math.max(0, count - 1)));
  const viewportNode = useRef<HTMLElement | null>(null);
  const alignToEdges = useCallback(
    (viewSize: number, slideSize: number, slideIndex: number) => {
      const track = viewportNode.current?.firstElementChild;
      const slide = track?.children[slideIndex];
      const lastSlide = track?.lastElementChild;
      if (
        !(track instanceof HTMLElement) ||
        !(slide instanceof HTMLElement) ||
        !(lastSlide instanceof HTMLElement)
      )
        return (viewSize - slideSize) / 2;

      // Match Embla's offset-based measurements, which ignore the track transform.
      return edgeAlignedOffset({
        viewSize,
        slideSize,
        slideStart: slide.offsetLeft - track.offsetLeft,
        contentSize:
          lastSlide.offsetLeft +
          lastSlide.offsetWidth -
          track.offsetLeft +
          (parseFloat(getComputedStyle(track).paddingRight) || 0),
        index: slideIndex,
        count: track.children.length,
      });
    },
    [],
  );
  const [emblaViewportRef, api] = useEmblaCarousel({
    align: edgeAligned ? alignToEdges : align,
    // Keep every image addressable, including when several snaps share an edge.
    containScroll: edgeAligned ? false : containScroll,
    slidesToScroll: 1,
    loop: false,
    startIndex: defaultIndex,
    watchDrag: draggable
      ? (_api, event) => {
          const target = event.target;
          return !(
            target instanceof Element &&
            target.closest('input,textarea,select,[data-carousel-no-drag]')
          );
        }
      : false,
  });

  const viewportRef: UseEmblaCarouselType[0] = useCallback(
    (node: HTMLElement | null) => {
      viewportNode.current = node;
      emblaViewportRef(node);
    },
    [emblaViewportRef],
  );

  const updateIndex = useCallback(
    (next: number) => {
      if (controlledIndex === undefined) setLocalIndex(next);
      onIndexChange?.(next);
    },
    [controlledIndex, onIndexChange],
  );

  useEffect(() => {
    if (!api) return;
    let pointerDown = false;
    const startPointer = () => {
      pointerDown = true;
    };
    const endPointer = () => {
      pointerDown = false;
    };
    const select = () => {
      const next = api.selectedScrollSnap();
      const snaps = api.scrollSnapList();
      // A click/drag settling on a shared edge snap must not select its first image.
      // Explicit arrows and dots still select each image, even at identical positions.
      if (edgeAligned && pointerDown && next !== index && snaps[next] === snaps[index]) {
        api.scrollTo(index, true);
        return;
      }
      updateIndex(next);
    };
    const measure = () => setMeasuredCount(api.scrollSnapList().length);
    const observeVisible = () => {
      const next = api.slidesInView();
      setVisibleIndexes((previous) =>
        previous.length === next.length && previous.every((value, i) => value === next[i])
          ? previous
          : next,
      );
    };
    measure();
    observeVisible();
    api.on('select', select);
    api.on('pointerDown', startPointer);
    api.on('pointerUp', endPointer);
    api.on('reInit', measure);
    api.on('slidesInView', observeVisible);
    api.on('reInit', observeVisible);
    return () => {
      api.off('select', select);
      api.off('pointerDown', startPointer);
      api.off('pointerUp', endPointer);
      api.off('reInit', measure);
      api.off('slidesInView', observeVisible);
      api.off('reInit', observeVisible);
    };
  }, [api, updateIndex, edgeAligned, index]);

  useEffect(() => {
    if (!api) return;
    const synchronize = () => {
      if (api.selectedScrollSnap() !== index) api.scrollTo(index, true);
    };
    synchronize();
    // Option changes rebuild Embla with its initial index; retain the selected image.
    api.on('reInit', synchronize);
    return () => {
      api.off('reInit', synchronize);
    };
  }, [api, index, count]);

  const goTo = useCallback(
    (next: number) => {
      const target = Math.max(0, Math.min(next, Math.max(0, count - 1)));
      if (api) api.scrollTo(target, reducedMotion);
      else updateIndex(target);
    },
    [api, count, reducedMotion, updateIndex],
  );

  return (
    <CarouselContext
      value={{
        viewportRef,
        index,
        count,
        visibleIndexes,
        setCount: setMeasuredCount,
        goTo,
        navigationVisibility,
      }}
    >
      <div
        {...props}
        role={props.role ?? 'group'}
        aria-roledescription={ui('shared.carousel')}
        aria-label={props['aria-label'] ?? label ?? ui('shared.carousel')}
        data-slot="carousel"
        data-navigation-visibility={navigationVisibility}
        data-edge-aligned={edgeAligned || undefined}
        className={cn(
          'group/carousel relative flex min-w-0 flex-col outline-none',
          className,
        )}
        tabIndex={props.tabIndex ?? 0}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          const target = event.target;
          if (
            event.defaultPrevented ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            (target instanceof HTMLElement &&
              (target.isContentEditable || target.closest('input,textarea,select')))
          )
            return;
          const next =
            event.key === 'ArrowLeft'
              ? index - 1
              : event.key === 'ArrowRight'
                ? index + 1
                : event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? count - 1
                    : null;
          if (next === null || count <= 1) return;
          event.preventDefault();
          event.stopPropagation();
          // The current slide becomes inert when it changes. Keep keyboard focus
          // on the carousel before hiding a focused slide's interactive content.
          if (target instanceof Element && target.closest('[data-slot="carousel-item"]'))
            event.currentTarget.focus({ preventScroll: true });
          goTo(next);
        }}
      >
        {children}
        {count > 1 && (
          <span
            data-slot="carousel-status"
            className="sr-only"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {ui('shared.carouselPosition', { current: index + 1, total: count })}
          </span>
        )}
      </div>
    </CarouselContext>
  );
}

export function CarouselViewport({
  className,
  onPointerDown,
  onPointerMove,
  onPointerCancel,
  onClickCapture,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const { viewportRef } = useCarousel();
  const gesture = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  return (
    <div
      {...props}
      ref={viewportRef}
      data-slot="carousel-viewport"
      className={cn('touch-pan-y touch-pinch-zoom overflow-hidden', className)}
      onPointerDown={(event) => {
        gesture.current = { x: event.clientX, y: event.clientY, dragged: false };
        onPointerDown?.(event);
      }}
      onPointerMove={(event) => {
        const current = gesture.current;
        if (current) {
          const dx = Math.abs(event.clientX - current.x);
          const dy = Math.abs(event.clientY - current.y);
          if (dx >= 8 && dx > dy) current.dragged = true;
        }
        onPointerMove?.(event);
      }}
      onPointerCancel={(event) => {
        gesture.current = null;
        onPointerCancel?.(event);
      }}
      onClickCapture={(event) => {
        if (event.detail > 0 && gesture.current?.dragged) {
          gesture.current = null;
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        gesture.current = null;
        onClickCapture?.(event);
      }}
    />
  );
}

export function CarouselTrack({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const { setCount } = useCarousel();
  const count = Children.count(children);
  useEffect(() => setCount(count), [count, setCount]);
  return (
    <div {...props} data-slot="carousel-track" className={cn('flex', className)}>
      {children}
    </div>
  );
}

export type CarouselItemProps = HTMLAttributes<HTMLDivElement> & { index: number };

export function CarouselItem({
  index: itemIndex,
  className,
  ...props
}: CarouselItemProps) {
  const ui = useUiTranslation();
  const { index, count } = useCarousel();
  const active = itemIndex === index;
  return (
    <div
      {...props}
      role={props.role ?? 'group'}
      aria-roledescription={ui('shared.carouselSlide')}
      aria-label={
        props['aria-label'] ??
        ui('shared.carouselPosition', { current: itemIndex + 1, total: count })
      }
      aria-hidden={!active || undefined}
      inert={!active || undefined}
      data-slot="carousel-item"
      data-active={active || undefined}
      className={cn('min-w-0 shrink-0 grow-0 basis-full', className)}
    />
  );
}

function navigationClassName(visibility: 'hover' | 'always' | 'responsive') {
  return cn(
    'absolute top-1/2 z-10 -translate-y-1/2 rounded-full bg-background/60 text-foreground shadow-sm hover:bg-background/75 active:-translate-y-1/2 active:bg-background/75 motion-reduce:transition-none',
    visibility === 'hover' && [
      'pointer-events-none opacity-0',
      'group-hover/carousel:pointer-events-auto group-hover/carousel:opacity-100',
      'group-focus-within/carousel:pointer-events-auto group-focus-within/carousel:opacity-100',
      '[@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100',
      '[@media(any-pointer:coarse)]:pointer-events-auto [@media(any-pointer:coarse)]:opacity-100',
    ],
    visibility === 'responsive' && [
      'hidden t:inline-flex',
      'd:pointer-events-none d:opacity-0',
      'd:group-hover/carousel:pointer-events-auto d:group-hover/carousel:opacity-100',
      'd:group-focus-within/carousel:pointer-events-auto d:group-focus-within/carousel:opacity-100',
    ],
  );
}

/** Floating previous arrow. The first slide has no previous button. */
export function CarouselPrevious({
  onClick,
  children,
  className,
  ...props
}: ButtonProps) {
  const ui = useUiTranslation();
  const { index, count, goTo, navigationVisibility } = useCarousel();
  if (count <= 1 || index <= 0) return null;
  return (
    <Button
      appearance="soft"
      tone="neutral"
      iconOnly
      size="sm"
      {...props}
      type="button"
      aria-label={props['aria-label'] ?? ui('shared.carouselPrevious')}
      data-carousel-control="previous"
      className={cn(navigationClassName(navigationVisibility), 'left-2', className)}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(event);
        if (event.defaultPrevented) return;
        // This arrow disappears on the first slide. Preserve keyboard focus.
        if (index === 1)
          event.currentTarget
            .closest<HTMLElement>('[data-slot="carousel"]')
            ?.focus({ preventScroll: true });
        goTo(index - 1);
      }}
    >
      {children ?? <ChevronLeft aria-hidden="true" />}
    </Button>
  );
}

/** Floating next arrow. The last slide has no next button. */
export function CarouselNext({ onClick, children, className, ...props }: ButtonProps) {
  const ui = useUiTranslation();
  const { index, count, goTo, navigationVisibility } = useCarousel();
  if (count <= 1 || index >= count - 1) return null;
  return (
    <Button
      appearance="soft"
      tone="neutral"
      iconOnly
      size="sm"
      {...props}
      type="button"
      aria-label={props['aria-label'] ?? ui('shared.carouselNext')}
      data-carousel-control="next"
      className={cn(navigationClassName(navigationVisibility), 'right-2', className)}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(event);
        if (event.defaultPrevented) return;
        // This arrow disappears on the last slide. Preserve keyboard focus.
        if (index === count - 2)
          event.currentTarget
            .closest<HTMLElement>('[data-slot="carousel"]')
            ?.focus({ preventScroll: true });
        goTo(index + 1);
      }}
    >
      {children ?? <ChevronRight aria-hidden="true" />}
    </Button>
  );
}

export type CarouselIndicatorPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

const indicatorPositions: Record<CarouselIndicatorPosition, string> = {
  'top-left': 'order-first mb-2 self-start',
  'top-center': 'order-first mb-2 self-center',
  'top-right': 'order-first mb-2 self-end',
  'bottom-left': 'order-last mt-2 self-start',
  'bottom-center': 'order-last mt-2 self-center',
  'bottom-right': 'order-last mt-2 self-end',
};

export type CarouselIndicatorsProps = HTMLAttributes<HTMLDivElement> & {
  getLabel?: (index: number) => string;
  /** Show the page indicators when there is more than one slide; defaults to true. */
  show?: boolean;
  /** Outside the viewport, above or below it; className can override placement and styles. */
  position?: CarouselIndicatorPosition;
};

export function CarouselIndicators({
  show = true,
  getLabel,
  position = 'bottom-center',
  className,
  ...props
}: CarouselIndicatorsProps) {
  const ui = useUiTranslation();
  const { index, count, goTo } = useCarousel();
  if (!show || count <= 1) return null;
  const visibleCount = Math.min(count, 7);
  const start = Math.max(0, Math.min(index - 3, count - visibleCount));
  return (
    <div
      {...props}
      data-slot="carousel-indicators"
      data-position={position}
      className={cn(
        'flex w-max max-w-full min-w-0 items-center justify-center',
        indicatorPositions[position],
        className,
      )}
    >
      {Array.from({ length: visibleCount }, (_, offset) => {
        const itemIndex = start + offset;
        const active = index === itemIndex;
        return (
          <button
            key={itemIndex}
            type="button"
            aria-label={
              getLabel?.(itemIndex) ??
              ui('shared.carouselGoToSlide', { number: itemIndex + 1 })
            }
            aria-current={active ? 'true' : undefined}
            className={cn(
              'flex h-5 w-4 min-w-0 shrink items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand',
              active && 'w-6',
            )}
            onClick={(event) => {
              event.stopPropagation();
              goTo(itemIndex);
            }}
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/40 transition-[width,background-color] duration-200 ease-out motion-reduce:transition-none',
                active && 'w-4 bg-brand',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

export type CarouselCounterProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  render?: (index: number, count: number) => ReactNode;
  /** Opt in to supplementary visible position text; defaults to hidden. */
  show?: boolean;
};

export function CarouselCounter({
  show = false,
  render,
  className,
  ...props
}: CarouselCounterProps) {
  const ui = useUiTranslation();
  const { index, count } = useCarousel();
  if (!show || count <= 1) return null;
  return (
    <span
      {...props}
      data-slot="carousel-counter"
      aria-label={ui('shared.carouselPosition', { current: index + 1, total: count })}
      className={cn('text-xs tabular-nums', className)}
    >
      {render?.(index, count) ?? `${index + 1} / ${count}`}
    </span>
  );
}
