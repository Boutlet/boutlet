/* eslint-disable jsx-a11y/no-static-element-interactions */
import React, { useEffect, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

type Props = {
  showScrollbar?: boolean;
  className?: string;
  containerClassName?: string;
  children: React.ReactNode;
};

export function DragScroll({
  showScrollbar = true,
  className,
  containerClassName,
  children,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // 드래그/클릭 구분용 상태
  const dragState = useRef({
    startX: 0,
    scrollLeft: 0,
    lastX: 0,
    velocity: 0,
  });

  const hasDragged = useRef(false); // ← 이게 중요!

  const momentumId = useRef<number | null>(null);

  const stopMomentum = () => {
    if (momentumId.current != null) {
      cancelAnimationFrame(momentumId.current);
      momentumId.current = null;
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    if (e.button !== 0) return; // 왼쪽 버튼만

    setIsDragging(true);
    stopMomentum();

    hasDragged.current = false;

    const { scrollLeft } = containerRef.current;

    dragState.current = {
      startX: e.clientX,
      scrollLeft,
      lastX: e.clientX,
      velocity: 0,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !containerRef.current) return;

    const { startX, scrollLeft: initialScrollLeft, lastX } = dragState.current;
    const dx = e.clientX - startX;

    // threshold 이상 움직이면 "드래그"로 판정
    if (Math.abs(dx) > 3) {
      hasDragged.current = true;
    }

    e.preventDefault(); // 텍스트 선택 방지

    containerRef.current.scrollLeft = initialScrollLeft - dx;

    const v = e.clientX - lastX;
    dragState.current.lastX = e.clientX;
    dragState.current.velocity = v;
  };

  const endDrag = () => {
    if (!isDragging || !containerRef.current) return;
    setIsDragging(false);

    if (!hasDragged.current) return; // 거의 안 움직였으면 관성도 없음

    let v = dragState.current.velocity;
    const decay = 0.95;

    const step = () => {
      if (!containerRef.current) return;

      v *= decay;
      if (Math.abs(v) < 0.5) {
        momentumId.current = null;
        return;
      }

      containerRef.current.scrollLeft -= v;
      momentumId.current = requestAnimationFrame(step);
    };

    momentumId.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // 캡처 단계에서 click을 가로채서, 드래그였으면 막아버림
    const clickCapture = (e: MouseEvent) => {
      if (hasDragged.current) {
        e.preventDefault();
        e.stopPropagation();
        hasDragged.current = false; // 한 번 소비하고 리셋
      }
    };

    el.addEventListener('click', clickCapture, true); // useCapture = true
    return () => {
      el.removeEventListener('click', clickCapture, true);
      stopMomentum();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        'scroll-none w-full cursor-grab overflow-x-auto overflow-y-hidden select-none',
        {
          'cursor-grabbing': isDragging,
          'scroll-hidden': !showScrollbar,
        },
        className,
      )}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseLeave={endDrag}
      onMouseUp={endDrag}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* 자식들을 가로로 나열 */}
      <div className={cn('flex gap-3', containerClassName)}>{children}</div>
    </div>
  );
}
