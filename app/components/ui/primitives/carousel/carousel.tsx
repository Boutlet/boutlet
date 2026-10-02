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

type CarouselContextValue = {
  viewportRef: UseEmblaCarouselType[0];
  index: number;
  count: number;
  setCount: (count: number) => void;
  goTo: (index: number) => void;
};

const CarouselContext = createContext<CarouselContextValue | null>(null);

function useCarousel() {
  const context = useContext(CarouselContext);
  if (!context) throw new Error('Carousel components must be used inside Carousel.');
  return context;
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
};

export function Carousel({
  index: controlledIndex,
  defaultIndex = 0,
  onIndexChange,
  count: providedCount,
  draggable = true,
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
  const count = providedCount ?? measuredCount;
  const requestedIndex = controlledIndex ?? localIndex;
  const index = Math.max(0, Math.min(requestedIndex, Math.max(0, count - 1)));
  const [viewportRef, api] = useEmblaCarousel({
    align: 'start',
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

  const updateIndex = useCallback(
    (next: number) => {
      if (controlledIndex === undefined) setLocalIndex(next);
      onIndexChange?.(next);
    },
    [controlledIndex, onIndexChange],
  );

  useEffect(() => {
    if (!api) return;
    const select = () => updateIndex(api.selectedScrollSnap());
    const measure = () => setMeasuredCount(api.scrollSnapList().length);
    measure();
    api.on('select', select);
    api.on('reInit', measure);
    return () => {
      api.off('select', select);
      api.off('reInit', measure);
    };
  }, [api, updateIndex]);

  useEffect(() => {
    if (api && api.selectedScrollSnap() !== index) api.scrollTo(index, true);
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
      value={{ viewportRef, index, count, setCount: setMeasuredCount, goTo }}
    >
      <div
        {...props}
        role={props.role ?? 'group'}
        aria-roledescription={ui('shared.carousel')}
        aria-label={props['aria-label'] ?? label ?? ui('shared.carousel')}
        data-slot="carousel"
        className={cn('relative min-w-0 outline-none', className)}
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

export function CarouselPrevious({ onClick, children, ...props }: ButtonProps) {
  const ui = useUiTranslation();
  const { index, goTo } = useCarousel();
  return (
    <Button
      appearance="ghost"
      tone="neutral"
      iconOnly
      size="sm"
      {...props}
      type="button"
      aria-label={props['aria-label'] ?? ui('shared.carouselPrevious')}
      data-slot="carousel-previous"
      disabled={props.disabled || index === 0}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(event);
        if (!event.defaultPrevented) goTo(index - 1);
      }}
    >
      {children ?? <ChevronLeft aria-hidden="true" />}
    </Button>
  );
}

export function CarouselNext({ onClick, children, ...props }: ButtonProps) {
  const ui = useUiTranslation();
  const { index, count, goTo } = useCarousel();
  return (
    <Button
      appearance="ghost"
      tone="neutral"
      iconOnly
      size="sm"
      {...props}
      type="button"
      aria-label={props['aria-label'] ?? ui('shared.carouselNext')}
      data-slot="carousel-next"
      disabled={props.disabled || index >= count - 1}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(event);
        if (!event.defaultPrevented) goTo(index + 1);
      }}
    >
      {children ?? <ChevronRight aria-hidden="true" />}
    </Button>
  );
}

export type CarouselIndicatorsProps = HTMLAttributes<HTMLDivElement> & {
  getLabel?: (index: number) => string;
};

export function CarouselIndicators({
  getLabel,
  className,
  ...props
}: CarouselIndicatorsProps) {
  const ui = useUiTranslation();
  const { index, count, goTo } = useCarousel();
  if (count <= 1) return null;
  const visibleCount = Math.min(count, 7);
  const start = Math.max(0, Math.min(index - 3, count - visibleCount));
  return (
    <div
      {...props}
      data-slot="carousel-indicators"
      className={cn('flex items-center justify-center gap-0.5', className)}
    >
      {Array.from({ length: visibleCount }, (_, offset) => {
        const itemIndex = start + offset;
        return (
          <button
            key={itemIndex}
            type="button"
            aria-label={
              getLabel?.(itemIndex) ??
              ui('shared.carouselGoToSlide', { number: itemIndex + 1 })
            }
            aria-current={index === itemIndex ? 'true' : undefined}
            className="flex size-6 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand"
            onClick={(event) => {
              event.stopPropagation();
              goTo(itemIndex);
            }}
          >
            <span
              aria-hidden="true"
              className={cn(
                'size-1.5 rounded-full bg-current opacity-30',
                index === itemIndex && 'opacity-100',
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
};

export function CarouselCounter({ render, className, ...props }: CarouselCounterProps) {
  const ui = useUiTranslation();
  const { index, count } = useCarousel();
  if (count <= 1) return null;
  return (
    <span
      {...props}
      data-slot="carousel-counter"
      aria-live="polite"
      aria-atomic="true"
      aria-label={ui('shared.carouselPosition', { current: index + 1, total: count })}
      className={cn('text-xs tabular-nums', className)}
    >
      {render?.(index, count) ?? `${index + 1} / ${count}`}
    </span>
  );
}
