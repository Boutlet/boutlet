// import { AnimatePresence, motion } from 'motion/react';
// import { Cursor } from 'motion-plus/react';
// import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
// import { FaCaretDown, FaCaretUp } from 'react-icons/fa';

// import type { Exchange } from '~/common/constants';
// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
// import { cn, decimalPlaces, toComma } from '~/lib/utils';

// import { ExchangeIcon } from '../elements/markets/exchange-icon';
// import LoadingDotsJumping from './loading-dots-jumping';

// // ====== Types ======
// export type ChartMode = 'line' | 'candle';

// // ====== Component ======
// interface Props {
//   isLoading: boolean;
//   candles: CommonCandle[];
//   exchange?: Exchange;
//   pair?: string;
//   priceScale?: number;
//   mode?: ChartMode;
//   padding?: { top?: number; right?: number; bottom?: number; left?: number };
//   axisR?: number; // 오른쪽 축 여백, default: 56
//   aspectRatio?: number; // width / height, default: 2 = 2:1
//   className?: string;
//   labelClassName?: string; // 오른쪽 축 라벨 클래스
// }

// export default memo(function MotionCandleChart({
//   isLoading,
//   candles,
//   exchange,
//   pair,
//   priceScale = 100,
//   mode = 'candle',
//   padding = { top: 8, right: 8, bottom: 8, left: 8 },
//   axisR = 56,
//   aspectRatio = 2,
//   className,
//   labelClassName,
// }: Props) {
//   const { t } = useRootLoaderData();
//   const [hoverIndex, setHoverIndex] = useState<number | null>(null);
//   const containerRef = useRef<HTMLDivElement | null>(null);
//   const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
//   const minMax = useMemo(() => decimalPlaces(priceScale), [priceScale]);
//   const formatNum = useCallback(
//     (n: number) => {
//       if (!isFinite(n)) return '-';
//       return toComma(n, minMax, minMax);
//     },
//     [minMax],
//   );
//   const Kv = useCallback(
//     ({ k, v }: { k: string; v: number }) => (
//       <div className="flex items-center gap-2">
//         <span
//           className={cn('w-9 text-[12px] text-muted-foreground/80', {
//             'text-[11px] tracking-tight': k === 'volume',
//           })}
//         >
//           {t.words[k] || k}
//         </span>
//         <span
//           className={cn('min-w-20 font-medium text-foreground/80 tabular-nums', {
//             'text-[12px] tracking-tighter': k === 'volume',
//           })}
//         >
//           {k !== 'volume' ? formatNum(v) : toComma(v, 2, 2)}
//         </span>
//       </div>
//     ),
//     [t, formatNum],
//   );

//   // ResizeObserver로 width = 부모 100%, height = width/aspectRatio
//   useEffect(() => {
//     if (!containerRef.current) return;
//     const ro = new ResizeObserver((entries) => {
//       for (const entry of entries) {
//         const w = entry.contentRect.width;
//         setDimensions({ width: w, height: w / aspectRatio });
//       }
//     });
//     ro.observe(containerRef.current);
//     return () => ro.disconnect();
//   }, [aspectRatio]);

//   const { width, height } = dimensions;

//   const AXIS_R = axisR;

//   // Layout
//   const innerW = Math.max(
//     0,
//     width - (padding.left ?? 0) - (padding.right ?? 0) - AXIS_R, // ← 오른쪽 라벨 여백 제외
//   );
//   const innerH = Math.max(0, height - (padding.top ?? 0) - (padding.bottom ?? 0));

//   // Domains
//   const minLow = useMemo(
//     () =>
//       candles.length
//         ? Math.min(
//             ...candles.map((d) => Math.min(d?.low ?? 0, d?.open ?? 0, d?.close ?? 0)),
//           )
//         : 0,
//     [candles],
//   );
//   const maxHigh = useMemo(
//     () =>
//       candles.length
//         ? Math.max(
//             ...candles.map((d) => Math.max(d?.high ?? 0, d?.open ?? 0, d?.close ?? 0)),
//           )
//         : 1,
//     [candles],
//   );

//   // Scales (simple linear)
//   const x = useCallback(
//     (i: number) => (i / Math.max(1, candles.length - 1)) * innerW + (padding.left ?? 0),
//     [candles.length, innerW, padding.left],
//   );
//   const y = useCallback(
//     (v: number) => {
//       // invert for SVG
//       const t = (v - minLow) / Math.max(1e-9, maxHigh - minLow);
//       const yy = (1 - t) * innerH + (padding.top ?? 0);
//       return yy;
//     },
//     [innerH, minLow, maxHigh, padding.top],
//   );

//   // Candle geometry
//   const barSpace = innerW / Math.max(1, candles.length);
//   const barWidth = Math.max(2, Math.min(24, barSpace * 0.7));

//   // Line path from close values
//   const linePath = useMemo(() => {
//     if (!candles.length) return '';
//     return candles
//       .map((d, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(d.close)}`)
//       .join(' ');
//   }, [candles, x, y]);

//   // 현재가(마지막 close)와 y좌표
//   const lastCandle = useMemo(
//     () => (candles.length ? candles[candles.length - 1] : null),
//     [candles],
//   );
//   const lastY = useMemo(
//     () => (lastCandle != null ? y(lastCandle.close) : null),
//     [lastCandle, y],
//   );

//   // 라벨 충돌 방지: 상하 패딩 안으로 클램프 (선택)
//   // const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
//   // const lastYClamped =
//   //   lastY == null
//   //     ? null
//   //     : clamp(lastY, (padding.top ?? 0) + 8, (padding.top ?? 0) + innerH - 8);
//   // const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
//   const lastYClamped = lastY;

//   // Mouse interaction
//   const svgRef = useRef<SVGSVGElement | null>(null);
//   const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
//     if (!svgRef.current || !candles.length) return;
//     const bounds = svgRef.current.getBoundingClientRect();
//     const px = e.clientX - bounds.left - (padding.left ?? 0);
//     const ratio = Math.min(1, Math.max(0, px / Math.max(1, innerW)));
//     const i = Math.round(ratio * (candles.length - 1));
//     setHoverIndex(i);
//   };
//   const onLeave = () => setHoverIndex(null);

//   // Tooltip values
//   const hovered = hoverIndex != null ? candles[hoverIndex] : null;
//   const prev = hoverIndex != null && hoverIndex > 0 ? candles[hoverIndex - 1] : null;
//   const pctChange = useMemo(() => {
//     if (!hovered || !prev) return null;
//     const base = mode === 'line' ? prev.close : hovered.open;
//     if (!base) return null;
//     return ((hovered.close - base) / base) * 100;
//   }, [hovered, prev, mode]);

//   // Grid lines (5 horizontals)
//   const gridY = useMemo(() => Array.from({ length: 5 }, (_, i) => (i + 1) / 5), []);

//   return (
//     <div
//       ref={containerRef}
//       className={cn(
//         'relative h-full w-full overflow-visible bg-background select-none',
//         className,
//       )}
//     >
//       {/* 로딩 오버레이 */}
//       {isLoading && (
//         <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80">
//           <LoadingDotsJumping dotClassName="bg-brand/70" />
//         </div>
//       )}

//       {/* 거래소, 페어 */}
//       {exchange && pair && hovered && (
//         <div className="absolute top-0 left-0 flex items-center gap-1 rounded-sm bg-background/85 px-1.5 py-1">
//           <ExchangeIcon exchange={exchange} className="size-3 text-muted-foreground" />
//           <span className="text-xs tracking-tight text-muted-foreground">
//             {pair.replace('-', '/')}
//           </span>
//         </div>
//       )}

//       {/* Chart */}
//       <svg
//         ref={svgRef}
//         width={width}
//         height={height}
//         viewBox={`0 0 ${width} ${height}`}
//         className="overflow-visible"
//         onPointerMove={onPointerMove}
//         onPointerLeave={onLeave}
//       >
//         <defs>
//           <linearGradient id="areaGradient" x1="0" x2="0" y1="0" y2="1">
//             <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.18" />
//             <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0" />
//           </linearGradient>
//         </defs>

//         {/* Grid + Right labels */}
//         {gridY.map((t, i) => {
//           // t: 0~1 (아래→위로 갈수록 t가 커지게 지정했으므로 그대로 사용)
//           const yy = (padding.top ?? 0) + (1 - t) * innerH;

//           // y 스케일 역변환으로 가격 계산
//           const value = minLow + t * (maxHigh - minLow);

//           return (
//             <g key={i} pointerEvents="none">
//               {/* 그리드 가로선 */}
//               <line
//                 x1={padding.left ?? 0}
//                 y1={yy}
//                 x2={(padding.left ?? 0) + innerW}
//                 y2={yy}
//                 stroke="var(--color-grid)"
//                 strokeWidth={1}
//                 strokeDasharray="5,5"
//               />

//               {/* 오른쪽 축 미세 틱(선택) */}
//               <line
//                 x1={(padding.left ?? 0) + innerW}
//                 y1={yy}
//                 x2={(padding.left ?? 0) + innerW + 6}
//                 y2={yy}
//                 stroke="var(--color-grid)"
//                 strokeWidth={1}
//               />

//               {/* 라벨 텍스트 */}
//               <text
//                 x={(padding.left ?? 0) + innerW + 12}
//                 y={yy}
//                 dominantBaseline="middle"
//                 textAnchor="start"
//                 className={cn(
//                   'fill-muted-foreground/80 text-[11px] tabular-nums',
//                   labelClassName,
//                 )}
//               >
//                 {formatNum(value)}
//               </text>
//             </g>
//           );
//         })}

//         {/* Area for line mode */}
//         {mode === 'line' && candles.length > 1 && (
//           <motion.path
//             d={`${linePath} L ${(padding.left ?? 0) + innerW},${(padding.top ?? 0) + innerH} L ${padding.left ?? 0},${(padding.top ?? 0) + innerH} Z`}
//             fill="url(#areaGradient)"
//             initial={{ opacity: 0 }}
//             animate={{ opacity: 1 }}
//             transition={{ duration: 0.6 }}
//           />
//         )}

//         {/* Main line */}
//         {mode === 'line' && candles.length > 1 && (
//           <motion.path
//             d={linePath}
//             fill="none"
//             stroke="var(--color-brand)"
//             strokeWidth={2}
//             initial={{ pathLength: 0 }}
//             animate={{ pathLength: 1 }}
//             transition={{ duration: 1.2, ease: 'easeInOut' }}
//           />
//         )}

//         {/* Candles */}
//         {mode === 'candle' &&
//           candles.map((d, i) => {
//             const cx = x(i);
//             const openY = y(d?.open ?? 0);
//             const closeY = y(d?.close ?? 0);
//             const highY = y(d?.high ?? 0);
//             const lowY = y(d?.low ?? 0);
//             const up = (d?.close ?? 0) >= (d?.open ?? 0);
//             const bodyTop = Math.min(openY, closeY);
//             const bodyH = Math.max(2, Math.abs(closeY - openY));
//             const wickX = cx;

//             return (
//               <g key={i}>
//                 {/* hit area */}
//                 <rect
//                   x={cx - barSpace / 2}
//                   y={padding.top ?? 0}
//                   width={barSpace}
//                   height={innerH}
//                   fill="transparent"
//                 />

//                 {/* wick */}
//                 <motion.line
//                   x1={wickX}
//                   x2={wickX}
//                   y1={highY}
//                   y2={lowY}
//                   stroke={up ? 'var(--color-positive)' : 'var(--color-negative)'}
//                   strokeWidth={1}
//                   initial={{
//                     opacity: 0,
//                     scaleY: 0.65,
//                     transformOrigin: `${wickX}px ${lowY}px`,
//                   }}
//                   animate={{ opacity: 1, scaleY: 1 }}
//                   transition={{ duration: 0.3, delay: i * 0.005 }}
//                 />

//                 {/* body */}
//                 <motion.rect
//                   x={cx - barWidth / 2}
//                   y={bodyTop}
//                   width={barWidth}
//                   height={bodyH}
//                   rx={2}
//                   fill={up ? 'var(--color-positive)' : 'var(--color-negative)'}
//                   stroke={up ? 'var(--color-positive)' : 'var(--color-negative)'}
//                   strokeWidth={2}
//                   initial={{
//                     opacity: 0,
//                     scaleY: 0.65,
//                     transformOrigin: `${cx}px ${bodyTop + bodyH}px`,
//                   }}
//                   animate={{ opacity: 1, scaleY: 1 }}
//                   transition={{ duration: 0.3, delay: i * 0.005 + 0.05 }}
//                 />
//               </g>
//             );
//           })}

//         {/* Crosshair & hover column */}
//         <AnimatePresence>
//           {hoverIndex != null && (
//             <motion.rect
//               key="hover-col"
//               x={x(hoverIndex) - barSpace / 2}
//               y={padding.top ?? 0}
//               width={barSpace}
//               height={innerH}
//               fill="var(--color-foreground)"
//               initial={{ opacity: 0 }}
//               animate={{ opacity: 0.04 }}
//               exit={{ opacity: 0 }}
//             />
//           )}
//         </AnimatePresence>

//         {/* Points for line mode */}
//         {mode === 'line' &&
//           candles.map((d, i) => (
//             <motion.circle
//               key={i}
//               cx={x(i)}
//               cy={y(d.close ?? 0)}
//               r={3}
//               opacity={hoverIndex === i ? 1 : 0}
//               fill={cn('var(--color-background)')}
//               stroke="var(--color-brand)"
//               strokeWidth={1}
//               animate={
//                 hoverIndex === i ? { scale: 1.4, opacity: 1 } : { scale: 1, opacity: 0 }
//               }
//             />
//           ))}

//         {/* === Current Price Line & Connector === */}
//         {lastYClamped != null && (
//           <g pointerEvents="none">
//             <line
//               x1={padding.left ?? 0}
//               y1={lastYClamped}
//               x2={(padding.left ?? 0) + innerW}
//               y2={lastYClamped}
//               stroke={
//                 lastCandle.close >= lastCandle.open
//                   ? 'var(--color-positive)'
//                   : 'var(--color-negative)'
//               }
//               strokeWidth={1}
//               strokeDasharray="2,4"
//             />

//             {/* 오른쪽 축 미세 틱(선택) */}
//             <line
//               x1={(padding.left ?? 0) + innerW}
//               y1={lastYClamped}
//               x2={(padding.left ?? 0) + innerW + 10}
//               y2={lastYClamped}
//               stroke={
//                 lastCandle.close >= lastCandle.open
//                   ? 'var(--color-positive)'
//                   : 'var(--color-negative)'
//               }
//               strokeWidth={1}
//             />

//             {/* 라벨 텍스트 */}
//             {(() => {
//               // 오른쪽 패널 범위 계산
//               const rightPaneStart = (padding.left ?? 0) + innerW; // 차트 오른쪽 끝
//               const rightPaneEnd = width; // SVG 우측(패딩 안쪽)
//               const badgeX = rightPaneStart + 10; // 배지 시작 x
//               const badgeW = Math.max(0, rightPaneEnd - badgeX); // 배지 폭(남은 영역 전부)
//               const badgeH = 18; // 배지 높이
//               const badgeR = 4; // 배지 라운드
//               const up = (lastCandle.close ?? 0) >= (lastCandle.open ?? 0);
//               const textX = (padding.left ?? 0) + innerW + 12;
//               return (
//                 <g>
//                   {/* 배경 배지 */}
//                   <rect
//                     x={badgeX}
//                     y={lastYClamped - badgeH / 2}
//                     width={badgeW}
//                     height={badgeH}
//                     rx={badgeR}
//                     fill={up ? 'var(--color-positive)' : 'var(--color-negative)'}
//                     opacity={0.85}
//                   />

//                   {/* 라벨 텍스트 (오른쪽 정렬) */}
//                   <text
//                     x={textX}
//                     y={lastYClamped}
//                     dominantBaseline="middle"
//                     textAnchor="start"
//                     className={cn(
//                       'text-[11px] font-semibold tabular-nums',
//                       labelClassName,
//                     )}
//                     style={{ fill: 'var(--color-background)' }}
//                   >
//                     {formatNum(lastCandle.close ?? 0)}
//                   </text>
//                 </g>
//               );
//             })()}
//           </g>
//         )}
//       </svg>

//       {/* Tooltip / Cursor */}
//       <AnimatePresence>
//         {hovered && (
//           <Cursor
//             key="cursor"
//             follow
//             initial={{ opacity: 0, scale: 0.9 }}
//             animate={{ opacity: 1, scale: 1 }}
//             exit={{ opacity: 0, scale: 0.95 }}
//             offset={{ x: 18, y: 18 }}
//           >
//             <div className="flex items-center gap-3 rounded-xl border bg-background px-3 py-2 text-[13px] text-foreground shadow-lg">
//               <div className="min-w-[140px]">
//                 <div className="text-muted-foreground/80">
//                   {new Date(hovered.timestamp).toLocaleString()}
//                 </div>
//                 {mode === 'candle' ? (
//                   <div>
//                     <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5">
//                       <Kv k="open" v={hovered?.open ?? 0} />
//                       <Kv k="close" v={hovered?.close ?? 0} />
//                       <Kv k="high" v={hovered?.high ?? 0} />
//                       <Kv k="low" v={hovered?.low ?? 0} />
//                     </div>
//                     <div className="mt-[3px]">
//                       <Kv k="volume" v={hovered.volume ?? 0} />
//                     </div>
//                   </div>
//                 ) : (
//                   <div className="flex items-center gap-2">
//                     <p className="tabular-nums">{formatNum(hovered.close ?? 0)}</p>
//                     {pctChange != null && (
//                       <div className={cn('flex items-center gap-[1.5px]', className)}>
//                         {pctChange && pctChange > 0 ? (
//                           <FaCaretUp className="size-2 text-positive" />
//                         ) : pctChange ? (
//                           <FaCaretDown className="size-2 text-negative" />
//                         ) : null}
//                         <p
//                           className={cn(
//                             'text-[11px] tracking-wide text-muted-foreground tabular-nums',
//                             {
//                               'text-positive/80!': pctChange > 0,
//                               'text-negative/80!': pctChange < 0,
//                             },
//                           )}
//                         >
//                           {`${pctChange > 0 ? '+' : ''}${toComma(pctChange, 2, 2)}`}
//                           <span className="text-[9px]">%</span>
//                         </p>
//                       </div>
//                     )}
//                   </div>
//                 )}
//               </div>
//             </div>
//           </Cursor>
//         )}
//       </AnimatePresence>
//     </div>
//   );
// });
