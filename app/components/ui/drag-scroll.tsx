/* eslint-disable jsx-a11y/no-static-element-interactions */
import React, { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

type Props = {
  showScrollbar?: boolean;
  className?: string;
  containerClassName?: string;
  children: React.ReactNode;
  showEdgeFade?: boolean;
};

export const DragScroll = React.forwardRef<HTMLDivElement, Props>(function DragScroll(
  { showScrollbar = true, className, containerClassName, children, showEdgeFade = true },
  forwardedRef,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const setRefs = (node: HTMLDivElement | null) => {
    containerRef.current = node;

    if (!forwardedRef) return;
    if (typeof forwardedRef === 'function') {
      forwardedRef(node);
    } else {
      forwardedRef.current = node;
    }
  };

  const dragState = useRef({
    startX: 0,
    scrollLeft: 0,
    lastX: 0,
    velocity: 0,
  });

  const hasDragged = useRef(false);
  const momentumId = useRef<number | null>(null);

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

  const beginDrag = (clientX: number) => {
    if (!containerRef.current) return;

    setIsDragging(true);
    stopMomentum();
    hasDragged.current = false;

    dragState.current = {
      startX: clientX,
      scrollLeft: containerRef.current.scrollLeft,
      lastX: clientX,
      velocity: 0,
    };
  };

  const updateDrag = (clientX: number) => {
    if (!containerRef.current) return;

    const { startX, scrollLeft: initialScrollLeft, lastX } = dragState.current;
    const dx = clientX - startX;

    if (Math.abs(dx) > 3) {
      hasDragged.current = true;
    }

    containerRef.current.scrollLeft = initialScrollLeft - dx;
    dragState.current.velocity = clientX - lastX;
    dragState.current.lastX = clientX;

    updateScrollState();
  };

  const endDrag = () => {
    if (!isDragging || !containerRef.current) return;

    setIsDragging(false);

    if (!hasDragged.current) return;

    let v = dragState.current.velocity;
    const decay = 0.95;

    const step = () => {
      if (!containerRef.current) return;

      v *= decay;
      if (Math.abs(v) < 0.5) {
        momentumId.current = null;
        updateScrollState();
        return;
      }

      containerRef.current.scrollLeft -= v;
      updateScrollState();
      momentumId.current = requestAnimationFrame(step);
    };

    momentumId.current = requestAnimationFrame(step);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    beginDrag(e.clientX);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    e.preventDefault();
    updateDrag(e.clientX);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    beginDrag(touch.clientX);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    if (!touch) return;
    updateDrag(touch.clientX);
  };

  const handleTouchEnd = () => {
    endDrag();
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;

    const canScrollX = el.scrollWidth > el.clientWidth;
    if (!canScrollX) return;

    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
      updateScrollState();
      return;
    }

    if (Math.abs(e.deltaX) > 0) {
      el.scrollLeft += e.deltaX;
      updateScrollState();
    }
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
          'scroll-none w-full touch-pan-y overflow-x-auto overflow-y-hidden select-none',
          {
            'cursor-grab': !isDragging,
            'cursor-grabbing': isDragging,
            'scroll-hidden': !showScrollbar,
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
        onWheel={handleWheel}
        onDragStart={(e) => e.preventDefault()}
      >
        <div className={cn('flex w-max', containerClassName)}>{children}</div>
      </div>
    </div>
  );
});
