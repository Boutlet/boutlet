import {
  motion,
  type TargetAndTransition,
  useAnimationControls,
  useReducedMotion,
} from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

interface VerticalTickerProps {
  items: React.ReactNode[];
  intervalMs?: number; // 기본 2000ms
  pauseOnHover?: boolean; // 기본 true
  className?: string; // 래퍼 스타일
  rowClassName?: string; // 각 줄 스타일
  durationSec?: number; // 슬라이드 애니메이션 시간 (기본 0.45s)
  ariaLabel?: string; // 스크린리더 라벨
  ease?: TargetAndTransition['transition']['ease'];
}

/**
 * VerticalTicker
 * - items[0]을 맨 뒤에 복제하여 자연스러운 루프 제공
 * - controls.start로 y를 -rowHeight * index 만큼 이동
 * - index === items.length에 도달 시 즉시 y=0으로 set하여 점프 리셋
 */
export default function VerticalTicker({
  items,
  intervalMs = 2000,
  pauseOnHover = true,
  className = '',
  rowClassName = '',
  durationSec = 0.45,
  ariaLabel = 'Announcements',
  ease = 'easeOut',
}: VerticalTickerProps) {
  const reduced = useReducedMotion();
  const controls = useAnimationControls();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);

  const [rowHeight, setRowHeight] = useState<number>(0);
  const [index, setIndex] = useState<number>(0); // 0..items.length (마지막은 복제 아이템)
  const [hovered, setHovered] = useState(false);

  // 아이템이 1개 이하면 굳이 슬라이드하지 않음
  const activeItems = useMemo(() => items ?? [], [items]);
  const extended = useMemo(
    () => (activeItems.length > 0 ? [...activeItems, activeItems[0]] : []),
    [activeItems],
  );

  // 첫 렌더 + 리사이즈 시 한 줄 높이 측정
  useEffect(() => {
    const measure = () => {
      if (rowRef.current) {
        const h = Math.ceil(rowRef.current.getBoundingClientRect().height);
        setRowHeight(h);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (rowRef.current) ro.observe(rowRef.current);
    return () => ro.disconnect();
  }, [items]);

  // 자동 슬라이드 타이머
  useEffect(() => {
    if (extended.length <= 1) return; // 슬라이드 불필요
    if (pauseOnHover && hovered) return; // 호버 일시정지

    const id = setInterval(async () => {
      const next = index + 1;

      // reduced motion이면 점프만(애니메이션 최소화)
      if (reduced) {
        if (next >= activeItems.length) {
          setIndex(0);
          await controls.set({ y: 0 });
        } else {
          setIndex(next);
          await controls.set({ y: -rowHeight * next });
        }
        return;
      }

      // 일반 케이스: 애니메이션으로 이동
      setIndex(next);
      await controls.start({
        y: -rowHeight * next,
        transition: { duration: durationSec, ease },
      });

      // 맨 끝(복제 아이템)에 도달 → 애니메이션 없이 처음으로 점프
      if (next >= activeItems.length) {
        await controls.set({ y: 0 });
        setIndex(0);
      }
    }, intervalMs);

    return () => clearInterval(id);
  }, [
    index,
    intervalMs,
    extended.length,
    activeItems.length,
    rowHeight,
    controls,
    durationSec,
    reduced,
    pauseOnHover,
    hovered,
    ease,
  ]);

  if (extended.length === 0) {
    return null;
  }

  return (
    <div
      ref={wrapperRef}
      aria-label={ariaLabel}
      aria-live="polite"
      className={cn('relative overflow-hidden', className)}
      onMouseEnter={() => pauseOnHover && setHovered(true)}
      onMouseLeave={() => pauseOnHover && setHovered(false)}
    >
      {/* 세로 스택 컨테이너 */}
      <motion.div
        animate={controls}
        style={{ willChange: 'transform' }}
        className="flex flex-col"
      >
        {extended.map((item, i) => (
          <div
            key={`row-${i}`}
            ref={i === 0 ? rowRef : undefined}
            className={cn('flex items-center gap-2', rowClassName)}
          >
            {item}
          </div>
        ))}
      </motion.div>
    </div>
  );
}
