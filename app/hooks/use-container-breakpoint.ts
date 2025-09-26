import { useLayoutEffect, useMemo, useRef, useState } from 'react';

/** Tailwind 기본값 (px) — 자유롭게 교체 가능 */
const DEFAULT_BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
  '3xl': 1792,
  '4xl': 1920,
  '5xl': 2048,
  '6xl': 2160,
  '7xl': 2304,
  '8xl': 2560,
  '9xl': 2880,
} as const;

type Breakpoints = Record<string, number>;

type Options = {
  /** 기본: inline(=width). height 기준으로 쓰고 싶으면 "block". */
  axis?: 'inline' | 'block';
  /** 기본: content-box. border-box 기준으로 관찰하려면 변경. */
  box?: 'content-box' | 'border-box' | 'device-pixel-content-box';
  /** 기본 브레이크포인트를 교체하고 싶을 때 */
  breakpoints?: Breakpoints;
};

type Result = {
  ref: React.RefObject<HTMLDivElement>;
  width: number;
  height: number;
  /** min-width 기반: width ≥ bp */
  up: Record<string, boolean>;
  /** 구간(only) 기반: bp ≤ width < nextBp */
  only: Record<string, boolean>;
  /** 현재 활성 구간 이름 (예: "md" | "lg" …) */
  active: string | null;
};

export function useContainerBreakpoints(options: Options = {}): Result {
  const {
    axis = 'inline',
    box = 'content-box',
    breakpoints = DEFAULT_BREAKPOINTS,
  } = options;

  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  // bp를 값 오름차순으로 정렬
  const sorted = useMemo(() => {
    const entries = Object.entries(breakpoints).sort((a, b) => a[1] - b[1]);
    const names = entries.map(([k]) => k);
    const values = entries.map(([, v]) => v);
    return { entries, names, values };
  }, [breakpoints]);

  useLayoutEffect(() => {
    if (!ref.current) return;

    let frame = 0;
    const el = ref.current;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      // contentRect는 content-box 기준. box 옵션에 맞춰 사용.
      // 대부분의 경우 content-box로 충분하고 가장 예측 가능.
      const { width, height } = entry.contentRect;

      // rAF로 잦은 동기 setState 방지
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setSize({ width, height });
      });
    });

    ro.observe(el, { box });
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [box]);

  const { up, only, active } = useMemo(() => {
    const inline = size.width;
    const block = size.height;
    const base = axis === 'inline' ? inline : block;

    // up: min-width 스타일 (Tailwind의 @md: 같이 동작)
    const upMap: Record<string, boolean> = {};
    for (const [name, px] of sorted.entries) {
      upMap[name] = base >= px;
    }

    // only: 구간 매칭 (smOnly, mdOnly처럼 한 구간에 정확히 속하는지)
    const onlyMap: Record<string, boolean> = {};
    let activeName: string | null = null;

    sorted.entries.forEach(([name, px], i) => {
      const next = sorted.values[i + 1] ?? Infinity;
      const isOnly = base >= px && base < next;
      onlyMap[name] = isOnly;
      if (isOnly) activeName = name;
    });

    return { up: upMap, only: onlyMap, active: activeName };
  }, [axis, size.width, size.height, sorted.entries, sorted.values]);

  return {
    ref,
    width: size.width,
    height: size.height,
    up,
    only,
    active,
  };
}
