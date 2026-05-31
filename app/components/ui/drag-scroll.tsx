/* eslint-disable jsx-a11y/no-static-element-interactions */
import React, { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

type Props = {
  showScrollbar?: boolean;
  /** When true, hides the scrollbar until hover (fade in/out). Takes precedence over showScrollbar. */
  hoverShowScrollbar?: boolean;
  className?: string;
  containerClassName?: string;
  children: React.ReactNode;
  showEdgeFade?: boolean;
  onMouseLeave?: React.MouseEventHandler<HTMLDivElement>;
};

type DragAxis = 'x' | 'y' | null;
const DRAG_SCROLL_IGNORE_SELECTOR = '[data-drag-scroll-ignore="true"]';

const setForwardedRef = <T,>(forwardedRef: React.ForwardedRef<T>, node: T | null) => {
  if (!forwardedRef) return;
  if (typeof forwardedRef === 'function') {
    forwardedRef(node);
  } else {
    forwardedRef.current = node;
  }
};

const shouldIgnoreDragScrollStart = (target: EventTarget | null) =>
  target instanceof Element && target.closest(DRAG_SCROLL_IGNORE_SELECTOR) !== null;

export const DragScroll = React.forwardRef<HTMLDivElement, Props>(function DragScroll(
  {
    showScrollbar = true,
    hoverShowScrollbar = false,
    className,
    containerClassName,
    children,
    showEdgeFade = true,
  },
  forwardedRef,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const dragState = useRef({
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    lastX: 0,
    velocity: 0,
    axis: null as DragAxis,
  });

  const hasDragged = useRef(false);
  const momentumId = useRef<number | null>(null);

  const setRefs = (node: HTMLDivElement | null) => {
    containerRef.current = node;
    setForwardedRef(forwardedRef, node);
  };

  const updateScrollState = () => {
    const el = containerRef.current;
    if (!el) return;

    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    const overflow = maxScrollLeft > 1;

    setHasOverflow(overflow);
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(el.scrollLeft < maxScrollLeft - 1);
  };

  const stopMomentum = () => {
    if (momentumId.current != null) {
      cancelAnimationFrame(momentumId.current);
      momentumId.current = null;
    }
  };

  const beginDrag = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;

    setIsDragging(true);
    stopMomentum();
    hasDragged.current = false;

    dragState.current = {
      startX: clientX,
      startY: clientY,
      scrollLeft: el.scrollLeft,
      lastX: clientX,
      velocity: 0,
      axis: null,
    };
  };

  const updateDrag = (
    clientX: number,
    clientY: number,
    e?: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>,
  ) => {
    const el = containerRef.current;
    if (!el) return;

    const state = dragState.current;
    const dx = clientX - state.startX;
    const dy = clientY - state.startY;

    if (state.axis === null) {
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (absX < 4 && absY < 4) return;

      state.axis = absX > absY ? 'x' : 'y';
    }

    if (state.axis === 'y') {
      return;
    }

    if (Math.abs(dx) > 3) {
      hasDragged.current = true;
    }

    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    el.scrollLeft = state.scrollLeft - dx;
    state.velocity = clientX - state.lastX;
    state.lastX = clientX;

    updateScrollState();
  };

  const endDrag = () => {
    const el = containerRef.current;
    if (!isDragging || !el) return;

    const { axis } = dragState.current;
    setIsDragging(false);

    if (!hasDragged.current || axis !== 'x') {
      dragState.current.axis = null;
      return;
    }

    let v = dragState.current.velocity;
    const decay = 0.95;

    const step = () => {
      const target = containerRef.current;
      if (!target) return;

      v *= decay;
      if (Math.abs(v) < 0.5) {
        momentumId.current = null;
        dragState.current.axis = null;
        updateScrollState();
        return;
      }

      target.scrollLeft -= v;
      updateScrollState();
      momentumId.current = requestAnimationFrame(step);
    };

    momentumId.current = requestAnimationFrame(step);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    beginDrag(e.clientX, e.clientY);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateDrag(e.clientX, e.clientY, e);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    beginDrag(touch.clientX, touch.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    if (!touch) return;
    updateDrag(touch.clientX, touch.clientY, e);
  };

  const handleTouchEnd = () => {
    endDrag();
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const clickCapture = (e: MouseEvent) => {
      if (hasDragged.current) {
        e.preventDefault();
        e.stopPropagation();
        hasDragged.current = false;
      }
    };

    const handleScroll = () => {
      updateScrollState();
    };

    const handleNativeWheel = (e: WheelEvent) => {
      const target = containerRef.current;
      if (!target) return;

      const maxScrollLeft = target.scrollWidth - target.clientWidth;
      const canScrollX = maxScrollLeft > 1;

      if (!canScrollX) return;

      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);

      // 일반 마우스 휠: 세로 입력을 가로 이동으로 변환
      if (absY > absX) {
        const prev = target.scrollLeft;
        target.scrollLeft += e.deltaY;

        if (target.scrollLeft !== prev) {
          e.preventDefault();
          e.stopPropagation();
          updateScrollState();
        }
        return;
      }

      // 트랙패드 가로 입력
      if (absX > 0) {
        const prev = target.scrollLeft;
        target.scrollLeft += e.deltaX;

        if (target.scrollLeft !== prev) {
          e.preventDefault();
          e.stopPropagation();
          updateScrollState();
        }
      }
    };

    updateScrollState();

    el.addEventListener('click', clickCapture, true);
    el.addEventListener('scroll', handleScroll, { passive: true });
    el.addEventListener('wheel', handleNativeWheel, {
      passive: false,
      capture: true,
    });

    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
    });

    resizeObserver.observe(el);

    const content = el.firstElementChild;
    if (content instanceof HTMLElement) {
      resizeObserver.observe(content);
    }

    return () => {
      el.removeEventListener('click', clickCapture, true);
      el.removeEventListener('scroll', handleScroll);
      el.removeEventListener('wheel', handleNativeWheel, true);
      resizeObserver.disconnect();
      stopMomentum();
    };
  }, []);

  const edgeMaskClass =
    !showEdgeFade || !hasOverflow
      ? ''
      : canScrollLeft && canScrollRight
        ? 'mask-[linear-gradient(to_right,transparent_0,black_20px,black_calc(100%-20px),transparent_100%)]'
        : canScrollRight
          ? 'mask-[linear-gradient(to_right,black_0,black_calc(100%-20px),transparent_100%)]'
          : canScrollLeft
            ? 'mask-[linear-gradient(to_right,transparent_0,black_20px,black_100%)]'
            : '';

  return (
    <div className="relative min-w-0">
      <div
        ref={setRefs}
        className={cn(
          'scroll-none w-full overflow-x-auto overflow-y-hidden overscroll-x-contain overscroll-y-none select-none',
          {
            'cursor-grab': !isDragging,
            'cursor-grabbing': isDragging,
            'scroll-hidden': !showScrollbar && !hoverShowScrollbar,
            'scroll-hover-reveal': hoverShowScrollbar,
          },
          edgeMaskClass,
          className,
        )}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseLeave={endDrag}
        onMouseUp={endDrag}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onDragStart={(e) => e.preventDefault()}
      >
        <div className={cn('flex w-max', containerClassName)}>{children}</div>
      </div>
    </div>
  );
});

export const DragScrollY = React.forwardRef<HTMLDivElement, Props>(function DragScrollY(
  {
    showScrollbar = true,
    hoverShowScrollbar = false,
    className,
    containerClassName,
    children,
    showEdgeFade = true,
    onMouseLeave,
  },
  forwardedRef,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollTop, setCanScrollTop] = useState(false);
  const [canScrollBottom, setCanScrollBottom] = useState(false);

  const dragState = useRef({
    startX: 0,
    startY: 0,
    scrollTop: 0,
    lastY: 0,
    velocity: 0,
    axis: null as DragAxis,
  });

  const hasDragged = useRef(false);
  const momentumId = useRef<number | null>(null);

  const setRefs = (node: HTMLDivElement | null) => {
    containerRef.current = node;
    setForwardedRef(forwardedRef, node);
  };

  const updateScrollState = () => {
    const el = containerRef.current;
    if (!el) return;

    const maxScrollTop = el.scrollHeight - el.clientHeight;
    const overflow = maxScrollTop > 1;

    setHasOverflow(overflow);
    setCanScrollTop(el.scrollTop > 1);
    setCanScrollBottom(el.scrollTop < maxScrollTop - 1);
  };

  const stopMomentum = () => {
    if (momentumId.current != null) {
      cancelAnimationFrame(momentumId.current);
      momentumId.current = null;
    }
  };

  const beginDrag = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;

    setIsDragging(true);
    stopMomentum();
    hasDragged.current = false;

    dragState.current = {
      startX: clientX,
      startY: clientY,
      scrollTop: el.scrollTop,
      lastY: clientY,
      velocity: 0,
      axis: null,
    };
  };

  const updateDrag = (
    clientX: number,
    clientY: number,
    e?: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>,
  ) => {
    const el = containerRef.current;
    if (!el) return;

    const state = dragState.current;
    const dx = clientX - state.startX;
    const dy = clientY - state.startY;

    if (state.axis === null) {
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (absX < 4 && absY < 4) return;

      state.axis = absX > absY ? 'x' : 'y';
    }

    if (state.axis === 'x') {
      return;
    }

    if (Math.abs(dy) > 3) {
      hasDragged.current = true;
    }

    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    el.scrollTop = state.scrollTop - dy;
    state.velocity = clientY - state.lastY;
    state.lastY = clientY;

    updateScrollState();
  };

  const endDrag = () => {
    const el = containerRef.current;
    if (!isDragging || !el) return;

    const { axis } = dragState.current;
    setIsDragging(false);

    if (!hasDragged.current || axis !== 'y') {
      dragState.current.axis = null;
      return;
    }

    let v = dragState.current.velocity;
    const decay = 0.95;

    const step = () => {
      const target = containerRef.current;
      if (!target) return;

      v *= decay;
      if (Math.abs(v) < 0.5) {
        momentumId.current = null;
        dragState.current.axis = null;
        updateScrollState();
        return;
      }

      target.scrollTop -= v;
      updateScrollState();
      momentumId.current = requestAnimationFrame(step);
    };

    momentumId.current = requestAnimationFrame(step);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (shouldIgnoreDragScrollStart(e.target)) return;
    beginDrag(e.clientX, e.clientY);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateDrag(e.clientX, e.clientY, e);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (shouldIgnoreDragScrollStart(e.target)) return;
    const touch = e.touches[0];
    if (!touch) return;
    beginDrag(touch.clientX, touch.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    if (!touch) return;
    updateDrag(touch.clientX, touch.clientY, e);
  };

  const handleTouchEnd = () => {
    endDrag();
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const clickCapture = (e: MouseEvent) => {
      if (hasDragged.current) {
        e.preventDefault();
        e.stopPropagation();
        hasDragged.current = false;
      }
    };

    const handleScroll = () => {
      updateScrollState();
    };

    updateScrollState();

    el.addEventListener('click', clickCapture, true);
    el.addEventListener('scroll', handleScroll, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
    });

    resizeObserver.observe(el);

    const content = el.firstElementChild;
    if (content instanceof HTMLElement) {
      resizeObserver.observe(content);
    }

    return () => {
      el.removeEventListener('click', clickCapture, true);
      el.removeEventListener('scroll', handleScroll);
      resizeObserver.disconnect();
      stopMomentum();
    };
  }, []);

  const edgeMaskClass =
    !showEdgeFade || !hasOverflow
      ? ''
      : canScrollTop && canScrollBottom
        ? 'mask-[linear-gradient(to_bottom,transparent_0,black_20px,black_calc(100%-20px),transparent_100%)]'
        : canScrollBottom
          ? 'mask-[linear-gradient(to_bottom,black_0,black_calc(100%-20px),transparent_100%)]'
          : canScrollTop
            ? 'mask-[linear-gradient(to_bottom,transparent_0,black_20px,black_100%)]'
            : '';

  return (
    <div className="relative h-full min-h-0 min-w-0" onMouseLeave={onMouseLeave}>
      <div
        ref={setRefs}
        className={cn(
          'scroll-none h-full overflow-x-hidden overflow-y-auto overscroll-x-none overscroll-y-contain select-none',
          {
            'cursor-grab': !isDragging,
            'cursor-grabbing': isDragging,
            'scroll-hidden': !showScrollbar && !hoverShowScrollbar,
            'scroll-hover-reveal': hoverShowScrollbar,
          },
          edgeMaskClass,
          className,
        )}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseLeave={endDrag}
        onMouseUp={endDrag}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onDragStart={(e) => e.preventDefault()}
      >
        <div className={cn('flex flex-col', containerClassName)}>{children}</div>
      </div>
    </div>
  );
});
