import { AnimatePresence, motion } from 'motion/react';
import { Cursor } from 'motion-plus/react';
import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FaCaretDown, FaCaretUp } from 'react-icons/fa';

import type { Exchange } from '~/common/constants';
import type { SafePost } from '~/common/types/data.types';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
import { cn, toComma } from '~/lib/utils';

import { ExchangeIcon } from '../../elements/markets/exchange-icon';
import LoadingDotsJumping from '../loading-dots-jumping';
import ChartFeedMarkers from './components/chart-feed-makers';
import { SvgBadgeText } from './components/svg-badge-text';

// ====== Types ======
export type ChartMode = 'line' | 'candle';

// 게시물 → 가장 가까운 캔들 인덱스(i) → x좌표(cx) 매핑
export type PostMarker = {
  post: SafePost;
  cx: number;
  ts: number;
};

export type PostCluster = {
  cx: number;
  posts: SafePost[];
  startTs: number;
  endTs: number;
};

// ====== Component ======
interface Props {
  isLoading: boolean;
  candles: CommonCandle[];
  exchange?: Exchange;
  pair?: string;
  decimals?: number;
  mode?: ChartMode;
  padding?: { top?: number; right?: number; bottom?: number; left?: number };
  axisR?: number; // 오른쪽 축 여백, default: 56
  aspectRatio?: number; // width / height, default: 2 = 2:1
  className?: string;
  labelClassName?: string; // 오른쪽 축 라벨 클래스
  /** 각 캔들의 최소 너비(px) */
  minCandleWidth?: number;
  /** 각 캔들의 최대 너비(px) – 너무 적은 캔들일 때 과하게 커지는 것 방지 */
  maxCandleWidth?: number;
  posts?: SafePost[];
  avatarSize?: number;
}

export default memo(function MotionCandleChart({
  isLoading,
  candles,
  exchange,
  pair,
  decimals = 2,
  mode = 'candle',
  padding = { top: 8, right: 8, bottom: 8, left: 8 },
  axisR = 56,
  aspectRatio = 2,
  className,
  labelClassName,
  minCandleWidth = 2,
  maxCandleWidth = 16,
  posts,
  avatarSize = 24,
}: Props) {
  const { t } = useRootLoaderData();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null); // 전체 컨테이너 (크기 측정용)
  const scrollRef = useRef<HTMLDivElement | null>(null); // 가로 스크롤 영역
  const zoomAnchorRef = useRef<{ anchorX: number; ratio: number } | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const formatNum = useCallback(
    (n: number) => {
      if (!isFinite(n)) return '-';
      return toComma(n, decimals, decimals);
    },
    [decimals],
  );
  const Kv = useCallback(
    ({ k, v }: { k: string; v: number }) => (
      <div className="flex items-center gap-2">
        <span
          className={cn('w-9 text-[12px] text-muted-foreground/80', {
            'text-[11px] tracking-tight': k === 'volume',
          })}
        >
          {t.words[k] || k}
        </span>
        <span
          className={cn('min-w-20 font-medium text-foreground/80 tabular-nums', {
            'text-[12px] tracking-tighter': k === 'volume',
          })}
        >
          {k !== 'volume' ? formatNum(v) : toComma(v, 2, 2)}
        </span>
      </div>
    ),
    [t, formatNum],
  );

  // ResizeObserver로 width = 부모 100%, height = width/aspectRatio
  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        setDimensions({ width: w, height: w / aspectRatio });
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [aspectRatio]);

  const { width, height } = dimensions;

  const AXIS_R = axisR;

  // 컨테이너에서 실제로 보이는 영역(inner viewport)
  const viewportInnerW = Math.max(
    0,
    width - (padding.left ?? 0) - (padding.right ?? 0) - AXIS_R,
  );

  const gap = 2; // 캔들 사이 간격(px)

  // "한 캔들 + 간격" 당 최소 크기
  const minPerCandle = minCandleWidth + gap;
  const maxPerCandle = maxCandleWidth + gap;

  // ⬇️ 줌 상태용 perCandle state 추가
  const [perCandle, setPerCandle] = useState<number | null>(null);

  // 보이는 영역에 꽉 채워서 그릴 때의 기본 per-candle 크기
  const fitPerCandle =
    candles.length > 0 ? viewportInnerW / candles.length + 2 : viewportInnerW;

  // 실제로 사용할 per-candle (state 또는 fitPerCandle를 clamp)
  const effectivePerCandle = useMemo(() => {
    const base = perCandle ?? fitPerCandle; // state가 없으면 기본값
    if (!Number.isFinite(base)) return minPerCandle;
    return Math.min(maxPerCandle, Math.max(minPerCandle, base));
  }, [perCandle, fitPerCandle, minPerCandle, maxPerCandle]);

  // 캔들 개수 * perCandle 이 보이는 영역보다 크면 => overflow 발생
  const contentInnerW =
    candles.length > 0 ? effectivePerCandle * candles.length : viewportInnerW;

  // 실제 SVG 전체 너비: 좌/우 패딩 + 오른쪽 축 여백까지 포함
  const svgWidth = contentInnerW + (padding.left ?? 0) + (padding.right ?? 0);

  // 이후 계산에서 사용할 innerW는 "컨텐츠 실제 차트 영역 너비"
  const innerW = contentInnerW;

  // Layout
  const innerH = Math.max(0, height - (padding.top ?? 0) - (padding.bottom ?? 0));

  /** 가격 / 거래량 영역 비율 */
  const PRICE_RATIO = 0.95; // 캔들 차트 영역
  const VOLUME_RATIO = 0.2; // 거래량 차트 영역

  const priceInnerH = innerH * PRICE_RATIO;
  const volumeInnerH = innerH * VOLUME_RATIO;
  const panelGap = innerH - priceInnerH - volumeInnerH;

  const priceTop = padding.top ?? 0;
  const priceBottom = priceTop + priceInnerH;

  const volumeTop = priceBottom + panelGap;
  const volumeBottom = volumeTop + volumeInnerH;

  // Domains
  const minLow = useMemo(
    () =>
      candles.length
        ? Math.min(
            ...candles.map((d) => Math.min(d?.low ?? 0, d?.open ?? 0, d?.close ?? 0)),
          )
        : 0,
    [candles],
  );
  const maxHigh = useMemo(
    () =>
      candles.length
        ? Math.max(
            ...candles.map((d) => Math.max(d?.high ?? 0, d?.open ?? 0, d?.close ?? 0)),
          )
        : 1,
    [candles],
  );

  // Candle geometry
  const barSpace = candles.length > 0 ? effectivePerCandle : 0;
  const barWidth = Math.min(maxCandleWidth, Math.max(minCandleWidth, barSpace - gap));

  // Scales (simple linear)
  const x = useCallback(
    (i: number) =>
      (padding.left ?? 0) + (candles.length > 0 ? barSpace * i + barSpace / 2 : 0),
    [padding.left, candles.length, barSpace],
  );

  const y = useCallback(
    (v: number) => {
      // invert for SVG (가격 영역만 사용)
      const t = (v - minLow) / Math.max(1e-9, maxHigh - minLow);
      const yy = (1 - t) * priceInnerH + priceTop;
      return yy;
    },
    [priceInnerH, minLow, maxHigh, priceTop],
  );

  // Line path from close values
  const linePath = useMemo(() => {
    if (!candles.length) return '';
    return candles
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(d.close)}`)
      .join(' ');
  }, [candles, x, y]);

  // 현재가(마지막 close)와 y좌표
  const lastCandle = useMemo(
    () => (candles.length ? candles[candles.length - 1] : null),
    [candles],
  );
  const lastY = useMemo(
    () => (lastCandle != null ? y(lastCandle.close) : null),
    [lastCandle, y],
  );
  const lastYClamped = lastY;

  // Mouse interaction
  const svgRef = useRef<SVGSVGElement | null>(null);
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current || !candles.length) return;
    const bounds = svgRef.current.getBoundingClientRect();
    const px = e.clientX - bounds.left - (padding.left ?? 0);
    const ratio = Math.min(1, Math.max(0, px / Math.max(1, innerW)));
    const i = Math.round(ratio * (candles.length - 1));
    setHoverIndex(i);
  };
  const onLeave = () => setHoverIndex(null);

  // Tooltip values
  const hovered = hoverIndex != null ? candles[hoverIndex] : null;
  const prev = hoverIndex != null && hoverIndex > 0 ? candles[hoverIndex - 1] : null;
  const pctChange = useMemo(() => {
    if (!hovered || !prev) return null;
    const base = mode === 'line' ? prev.close : hovered.open;
    if (!base) return null;
    return ((hovered.close - base) / base) * 100;
  }, [hovered, prev, mode]);

  // Grid lines (5 horizontals)
  const gridY = useMemo(() => Array.from({ length: 5 }, (_, i) => (i + 1) / 5), []);

  // Drag Scroll
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragScrollLeftRef = useRef(0);
  const [dragging, setDragging] = useState(false);

  const onDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrollRef.current) return;
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragScrollLeftRef.current = scrollRef.current.scrollLeft;
    scrollRef.current.setPointerCapture?.(e.pointerId);
    setDragging(true);
  };

  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || !scrollRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    scrollRef.current.scrollLeft = dragScrollLeftRef.current - dx;
  };

  const onDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrollRef.current) return;
    isDraggingRef.current = false;
    scrollRef.current.releasePointerCapture?.(e.pointerId);
    setDragging(false);
  };

  // 마우스 휠 줌 인/아웃
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (!candles.length) return;

      // 부모로 스크롤 전달 막기
      e.preventDefault();
      e.stopPropagation();

      const direction = e.deltaY < 0 ? 1 : -1;
      const zoomFactor = 0.05;

      const current = perCandle ?? fitPerCandle;
      let next = direction > 0 ? current * (1 + zoomFactor) : current * (1 - zoomFactor);

      if (!Number.isFinite(next)) return;
      if (next < minPerCandle) next = minPerCandle;
      if (next > maxPerCandle) next = maxPerCandle;
      if (next === current) return;

      zoomAnchorRef.current = {
        anchorX: el.scrollLeft + el.clientWidth,
        ratio: next / current,
      };
      setPerCandle(next);
    };

    // ⬇️ 핵심: passive: false 로 등록해야 preventDefault가 먹음
    el.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [candles.length, fitPerCandle, minPerCandle, maxPerCandle, perCandle, padding.left]);

  // 휠 줌 후 오른쪽 끝 기준 scrollLeft 보정
  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current;
    const el = scrollRef.current;
    if (!anchor || !el) return;

    const leftPad = (padding.left ?? 0) + axisR;
    const nextScrollLeft =
      leftPad + (anchor.anchorX - leftPad) * anchor.ratio - el.clientWidth;
    const maxScrollLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollLeft = Math.min(maxScrollLeft, Math.max(0, nextScrollLeft));

    zoomAnchorRef.current = null;
  }, [perCandle, padding.left, axisR]);

  // 렌더링시 스크롤 우측 초기화
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (!candles.length) return;

    // 레이아웃 계산 끝난 뒤에 스크롤
    requestAnimationFrame(() => {
      el.scrollLeft = el.scrollWidth;
      setTimeout(() => {
        if (el.scrollLeft !== el.scrollWidth) {
          el.scrollLeft = el.scrollWidth;
        }
        setTimeout(() => {
          if (el.scrollLeft !== el.scrollWidth) {
            el.scrollLeft = el.scrollWidth;
          }
        }, 40);
      }, 10);
    });
  }, [candles.length, exchange]);

  // 볼륨
  // Volume domain
  const hasVolume = useMemo(
    () => candles.some((c) => Number.isFinite(c.volume)),
    [candles],
  );

  const maxVolume = useMemo(
    () =>
      hasVolume
        ? Math.max(...candles.map((c) => (Number.isFinite(c.volume) ? c.volume : 0)), 1)
        : 1,
    [candles, hasVolume],
  );

  const yVolume = useCallback(
    (v: number) => {
      const ratio = Math.max(0, Math.min(1, v / maxVolume));
      // 아래에서 위로 올라가야 하므로 ratio를 그대로 사용
      const h = ratio * volumeInnerH;
      return volumeBottom - h;
    },
    [maxVolume, volumeInnerH, volumeBottom],
  );

  const candleMinTs = useMemo(() => {
    if (!candles.length) return null;
    return +new Date(candles[0].timestamp); // 정렬되어 있다고 가정
  }, [candles]);

  const candleMaxTs = useMemo(() => {
    if (!candles.length) return null;
    return +new Date(candles[candles.length - 1].timestamp);
  }, [candles]);

  // 포스트 클러스터
  const isMobileOrTablet = useMobileOrTabletQuery();
  const socialClusters = useMemo<PostCluster[]>(() => {
    if (!posts?.length || !candles.length || candleMinTs == null || candleMaxTs == null) {
      return [];
    }

    // 🔹 먼저 캔들 범위에 속하는 포스트만 남긴다
    const inRangeSocials = posts.filter((post) => {
      const ts = +new Date(post.publishedAt);
      return ts >= candleMinTs && ts <= candleMaxTs;
    });

    if (!inRangeSocials.length) return [];

    const items: PostMarker[] = inRangeSocials.map((post) => {
      const ts = +new Date(post.publishedAt);

      // 여기서부터는 "캔들 범위 안에 있는 포스트들"만 들어온다
      let bestIdx = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < candles.length; i++) {
        const cTs = +new Date(candles[i].timestamp);
        const diff = Math.abs(cTs - ts);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }

      return { post, cx: x(bestIdx), ts };
    });

    items.sort((a, b) => a.cx - b.cx);

    const overlapThreshold = Math.max(
      avatarSize * (isMobileOrTablet ? 2.1 : 2),
      effectivePerCandle * 0.8,
    );

    const clusters: PostCluster[] = [];
    for (const item of items) {
      const last = clusters[clusters.length - 1];
      if (last && Math.abs(last.cx - item.cx) <= overlapThreshold) {
        last.posts.push(item.post);
        last.startTs = Math.min(last.startTs, item.ts);
        last.endTs = Math.max(last.endTs, item.ts);
      } else {
        clusters.push({
          cx: item.cx,
          posts: [item.post],
          startTs: item.ts,
          endTs: item.ts,
        });
      }
    }

    clusters.forEach((cluster) => {
      cluster.posts.sort((a, b) => {
        return +new Date(b.publishedAt) - +new Date(a.publishedAt);
      });
    });

    return clusters;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts, candles, x, effectivePerCandle, candleMinTs, candleMaxTs, isMobileOrTablet]);

  return (
    <div
      ref={containerRef}
      className={cn('relative h-full w-full bg-background select-none', className)}
    >
      {/* 로딩 오버레이 */}
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80">
          <LoadingDotsJumping dotClassName="bg-brand/70" />
        </div>
      )}

      {/* 거래소, 페어 */}
      {exchange && pair && hovered && (
        <div className="absolute top-0 left-0 z-20 flex items-center gap-1 rounded-sm bg-background/85 px-1.5 py-1">
          <ExchangeIcon exchange={exchange} className="size-3 text-muted-foreground" />
          <span className="text-xs tracking-tight text-muted-foreground">
            {pair.replace('-', '/')}
          </span>
        </div>
      )}

      {/* Chart */}
      <div
        ref={scrollRef}
        className={cn(
          'scroll-hidden h-full w-full overflow-x-auto overflow-y-hidden overscroll-none',
          dragging ? 'cursor-grabbing' : 'cursor-crosshair',
        )}
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerLeave={onDragEnd}
      >
        <div
          style={{ paddingRight: AXIS_R }}
          className="relative inline-block overflow-visible pb-4"
        >
          <svg
            ref={svgRef}
            width={svgWidth} // ⬅︎ 여기서 svgWidth는 더 이상 AXIS_R을 포함하지 않게 변경
            height={height}
            viewBox={`0 0 ${svgWidth} ${height}`}
            className="overflow-visible"
            onPointerMove={onPointerMove}
            onPointerLeave={onLeave}
          >
            <defs>
              <linearGradient id="areaGradient" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.18" />
                <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Grid (수평선만) */}
            {gridY.map((t, i) => {
              const yy = (padding.top ?? 0) + (1 - t) * priceInnerH;

              return (
                <g key={i} pointerEvents="none">
                  <line
                    x1={padding.left ?? 0}
                    y1={yy}
                    x2={(padding.left ?? 0) + innerW}
                    y2={yy}
                    stroke="var(--color-grid)"
                    strokeWidth={1}
                    strokeDasharray="5,5"
                  />
                </g>
              );
            })}

            {/* === Current Price Line (스크롤 영역) === */}
            {lastYClamped != null && lastCandle && (
              <g pointerEvents="none">
                <line
                  x1={padding.left ?? 0}
                  y1={lastYClamped}
                  x2={(padding.left ?? 0) + innerW}
                  y2={lastYClamped}
                  stroke={
                    lastCandle.close >= lastCandle.open
                      ? 'var(--color-positive)'
                      : 'var(--color-negative)'
                  }
                  strokeWidth={1}
                  strokeDasharray="2,4"
                />
              </g>
            )}

            {/* Area for line mode */}
            {mode === 'line' && candles.length > 1 && (
              <motion.path
                d={`${linePath} L ${(padding.left ?? 0) + innerW},${(padding.top ?? 0) + innerH} L ${padding.left ?? 0},${(padding.top ?? 0) + innerH} Z`}
                fill="url(#areaGradient)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5 }}
              />
            )}

            {/* Main line */}
            {mode === 'line' && candles.length > 1 && (
              <motion.path
                d={linePath}
                fill="none"
                stroke="var(--color-brand)"
                strokeWidth={2}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.0, ease: 'easeInOut' }}
              />
            )}

            {/* Candles */}
            {mode === 'candle' &&
              candles.map((d, i) => {
                const cx = x(i);
                const openY = y(d?.open ?? 0);
                const closeY = y(d?.close ?? 0);
                const highY = y(d?.high ?? 0);
                const lowY = y(d?.low ?? 0);
                const up = (d?.close ?? 0) >= (d?.open ?? 0);
                const bodyTop = Math.min(openY, closeY);
                const bodyH = Math.max(2, Math.abs(closeY - openY));
                const wickX = cx;

                return (
                  <g key={i}>
                    {/* hit area */}
                    <rect
                      x={cx - barSpace / 2}
                      y={padding.top ?? 0}
                      width={barSpace}
                      height={innerH}
                      fill="transparent"
                    />

                    {/* wick */}
                    <motion.line
                      x1={wickX}
                      x2={wickX}
                      y1={highY}
                      y2={lowY}
                      stroke={up ? 'var(--color-positive)' : 'var(--color-negative)'}
                      strokeWidth={1}
                      initial={{
                        opacity: 0,
                        scaleY: 0.65,
                        transformOrigin: `${wickX}px ${lowY}px`,
                      }}
                      animate={{ opacity: 1, scaleY: 1 }}
                      transition={{ duration: 0.25, delay: i * 0.0045 }}
                    />

                    {/* body */}
                    <motion.rect
                      x={cx - barWidth / 2}
                      y={bodyTop}
                      width={barWidth}
                      height={bodyH}
                      rx={1}
                      fill={up ? 'var(--color-positive)' : 'var(--color-negative)'}
                      stroke={up ? 'var(--color-positive)' : 'var(--color-negative)'}
                      strokeWidth={2}
                      initial={{
                        opacity: 0,
                        scaleY: 0.65,
                        transformOrigin: `${cx}px ${bodyTop + bodyH}px`,
                      }}
                      animate={{ opacity: 1, scaleY: 1 }}
                      transition={{ duration: 0.25, delay: i * 0.0045 + 0.05 }}
                    />
                  </g>
                );
              })}

            {/* ===== Volume Bars (Bottom Panel) ===== */}
            {mode === 'candle' && hasVolume && (
              <g>
                {/* 배경 영역 살짝 톤 다운 */}
                <rect
                  x={padding.left ?? 0}
                  y={volumeTop}
                  width={innerW}
                  height={volumeInnerH}
                  fill="transparent"
                  opacity={0.6}
                />

                {/* 가로 기준선 하나 정도 (0선처럼) */}
                {/* <line
                  x1={padding.left ?? 0}
                  y1={volumeBottom}
                  x2={(padding.left ?? 0) + innerW}
                  y2={volumeBottom}
                  stroke="var(--color-grid)"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                  opacity={0.7}
                /> */}

                {candles.map((d, i) => {
                  const cx = x(i);
                  const up = (d?.close ?? 0) >= (d?.open ?? 0);
                  const vol = Number.isFinite(d.volume) ? d.volume : 0;

                  const barX = cx - barWidth / 2;
                  const barY = yVolume(vol);
                  const barH = Math.max(1, volumeBottom - barY);

                  return (
                    <motion.rect
                      key={`vol-${i}`}
                      x={barX}
                      y={barY}
                      width={barWidth}
                      height={barH}
                      rx={1}
                      fill={
                        up
                          ? 'color-mix(in srgb, var(--color-positive) 20%, transparent)'
                          : 'color-mix(in srgb, var(--color-negative) 20%, transparent)'
                      }
                      stroke="transparent"
                      initial={{
                        opacity: 0,
                        scaleY: 0.2,
                      }}
                      animate={{ opacity: 0.9, scaleY: 1 }}
                      transition={{ duration: 0.25, delay: i * 0.0045 }}
                    />
                  );
                })}
              </g>
            )}

            {/* Crosshair & hover column */}
            <AnimatePresence>
              {hoverIndex != null && (
                <motion.rect
                  key="hover-col"
                  x={x(hoverIndex) - barSpace / 2}
                  y={padding.top ?? 0}
                  width={barSpace}
                  height={innerH}
                  fill="var(--color-foreground)"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.04 }}
                  exit={{ opacity: 0 }}
                />
              )}
            </AnimatePresence>

            {/* Points for line mode */}
            {mode === 'line' &&
              candles.map((d, i) => (
                <motion.circle
                  key={i}
                  cx={x(i)}
                  cy={y(d.close ?? 0)}
                  r={3}
                  opacity={hoverIndex === i ? 1 : 0}
                  fill={cn('var(--color-background)')}
                  stroke="var(--color-brand)"
                  strokeWidth={1}
                  animate={
                    hoverIndex === i
                      ? { scale: 1.4, opacity: 1 }
                      : { scale: 1, opacity: 0 }
                  }
                />
              ))}

            {/* === Current Price Line & Connector === */}
            {lastYClamped != null && (
              <g pointerEvents="none">
                <line
                  x1={padding.left ?? 0}
                  y1={lastYClamped}
                  x2={(padding.left ?? 0) + innerW}
                  y2={lastYClamped}
                  stroke={
                    lastCandle.close >= lastCandle.open
                      ? 'var(--color-positive)'
                      : 'var(--color-negative)'
                  }
                  strokeWidth={1}
                  strokeDasharray="2,4"
                />

                {/* 오른쪽 축 미세 틱(선택) */}
                <line
                  x1={(padding.left ?? 0) + innerW}
                  y1={lastYClamped}
                  x2={(padding.left ?? 0) + innerW + 10}
                  y2={lastYClamped}
                  stroke={
                    lastCandle.close >= lastCandle.open
                      ? 'var(--color-positive)'
                      : 'var(--color-negative)'
                  }
                  strokeWidth={1}
                />
              </g>
            )}
          </svg>

          {/* ⬇️ 여기 아래에 아바타 링크 버튼들 렌더 */}
          {socialClusters && socialClusters.length > 0 && (
            <ChartFeedMarkers
              clusters={socialClusters}
              volumeBottom={volumeBottom}
              avatarSize={avatarSize}
            />
          )}
        </div>
      </div>

      {/* 우측에 고정되는 축 + 현재가 배지 */}
      <div
        className="pointer-events-none absolute inset-y-0 right-0 z-10 bg-background/80"
        style={{ width: AXIS_R, height }}
      >
        <svg
          width={AXIS_R}
          height={height}
          viewBox={`0 0 ${AXIS_R} ${height}`}
          className="block"
        >
          {/* 우측 고정 축 SVG 안 */}
          {gridY.map((t, i) => {
            const value = minLow + t * (maxHigh - minLow);
            const yy = y(value); // 같은 y 스케일 재사용

            return (
              <g key={i} pointerEvents="none">
                {/* 왼쪽에서 짧은 틱 */}
                <line
                  x1={0}
                  y1={yy}
                  x2={6}
                  y2={yy}
                  stroke="var(--color-grid)"
                  strokeWidth={1}
                />
                {/* 라벨 */}
                <text
                  x={10}
                  y={yy}
                  dominantBaseline="middle"
                  textAnchor="start"
                  className={cn(
                    'fill-muted-foreground/80 text-[11px] tabular-nums',
                    labelClassName,
                  )}
                >
                  {formatNum(value)}
                </text>
              </g>
            );
          })}

          {/* 현재가 커넥터 + 배지 */}
          {lastYClamped != null && lastCandle && (
            <g pointerEvents="none">
              {/* 커넥터 (틱) */}
              <line
                x1={0}
                y1={lastYClamped}
                x2={10}
                y2={lastYClamped}
                stroke={
                  lastCandle.close >= lastCandle.open
                    ? 'var(--color-positive)'
                    : 'var(--color-negative)'
                }
                strokeWidth={1}
              />

              {/* 배지 */}
              <SvgBadgeText
                x={10}
                y={lastYClamped}
                text={formatNum(lastCandle.close ?? 0)}
                padX={3}
                padY={1.5}
                rx={4}
                bg={
                  lastCandle.close >= lastCandle.open
                    ? 'var(--color-positive)'
                    : 'var(--color-negative)'
                }
                fg="var(--color-background)"
                className={cn('font-semibold', labelClassName)}
              />
            </g>
          )}
        </svg>
      </div>

      {/* Tooltip / Cursor */}
      <AnimatePresence>
        {hovered && (
          <Cursor
            key="cursor"
            follow
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            offset={{ x: 18, y: 18 }}
          >
            <div className="flex items-center gap-3 rounded-xl border bg-background px-3 py-2 text-[13px] text-foreground shadow-lg">
              <div className="min-w-35">
                <div className="text-muted-foreground/80">
                  {new Date(hovered.timestamp).toLocaleString()}
                </div>
                {mode === 'candle' ? (
                  <div>
                    <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5">
                      <Kv k="open" v={hovered?.open ?? 0} />
                      <Kv k="close" v={hovered?.close ?? 0} />
                      <Kv k="high" v={hovered?.high ?? 0} />
                      <Kv k="low" v={hovered?.low ?? 0} />
                    </div>
                    <div className="mt-0.75">
                      <Kv k="volume" v={hovered.volume ?? 0} />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <p className="tabular-nums">{formatNum(hovered.close ?? 0)}</p>
                    {pctChange != null && (
                      <div className={cn('flex items-center gap-[1.5px]', className)}>
                        {pctChange && pctChange > 0 ? (
                          <FaCaretUp className="size-2 text-positive" />
                        ) : pctChange ? (
                          <FaCaretDown className="size-2 text-negative" />
                        ) : null}
                        <p
                          className={cn(
                            'text-[11px] tracking-wide text-muted-foreground tabular-nums',
                            {
                              'text-positive/80!': pctChange > 0,
                              'text-negative/80!': pctChange < 0,
                            },
                          )}
                        >
                          {`${pctChange > 0 ? '+' : ''}${toComma(pctChange, 2, 2)}`}
                          <span className="text-[9px]">%</span>
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Cursor>
        )}
      </AnimatePresence>
    </div>
  );
});
