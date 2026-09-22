import { ChevronLeft, ChevronRight, MessageSquare, Minus, Plus } from 'lucide-react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { Button, ButtonSpinner } from '~/components/ui/primitives/button';
import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import type {
  MarketChartMarker,
  MarketChartRange,
  MarketChartSelection,
} from '~/lib/markets/chart-math';
import {
  candleIndexAtTime,
  chartPriceDomain,
  chartWindow,
  clusterChartMarkers,
  normalizeChartCandles,
} from '~/lib/markets/chart-math';
import { useMarketTimeZone } from '~/lib/markets/use-market-time-zone';

import { CandlePlot } from './candle-plot';

export type MarketChartMode = 'candle' | 'line';

export interface MarketCandleChartProps {
  candles: readonly CommonCandle[];
  intervalMs: number;
  pair?: string;
  quote?: string;
  mode?: MarketChartMode;
  isLoading?: boolean;
  markers?: readonly MarketChartMarker[];
  selectedRange?: MarketChartRange | null;
  onSelectRange?: (range: MarketChartSelection) => void;
  className?: string;
}

const EMPTY_MARKERS: MarketChartMarker[] = [];
const UP = 'var(--bui-positive)';
const DOWN = 'var(--bui-negative)';

function LastPriceHighlight({
  candle,
  left,
  plotWidth,
  right,
  y,
  domain,
  label,
}: {
  candle: CommonCandle;
  left: number;
  plotWidth: number;
  right: number;
  y: (value: number) => number;
  domain: { min: number; max: number };
  label: string;
}) {
  if (candle.close < domain.min || candle.close > domain.max) return null;
  const lastY = y(candle.close);
  const color = candle.close >= candle.open ? UP : DOWN;
  const width = Math.min(right - 2, Math.max(36, label.length * 6.2 + 10));
  const height = 16;
  const x = left + plotWidth + 3;
  const top = Math.min(
    y(domain.min) - height / 2,
    Math.max(y(domain.max) - height / 2, lastY - height / 2),
  );
  return (
    <g pointerEvents="none">
      <line
        x1={left}
        x2={left + plotWidth}
        y1={lastY}
        y2={lastY}
        stroke={color}
        strokeWidth={1}
        strokeDasharray="2 4"
      />
      <line
        x1={left + plotWidth}
        x2={x}
        y1={lastY}
        y2={lastY}
        stroke={color}
        strokeWidth={1}
      />
      <rect x={x} y={top} width={width} height={height} rx={4} fill={color} />
      <text
        x={x + width / 2}
        y={top + height / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fill="white"
        className="text-[10px] font-semibold tabular-nums"
      >
        {label}
      </text>
    </g>
  );
}

/** Stateless market input; interaction state and the visible SVG window stay local. */
export const MarketCandleChart = memo(function MarketCandleChart({
  candles: input,
  intervalMs,
  pair = '',
  quote = '',
  mode = 'candle',
  isLoading = false,
  markers = EMPTY_MARKERS,
  selectedRange,
  onSelectRange,
  className,
}: MarketCandleChartProps) {
  const t = useUiTranslation();
  const language = useUiLanguage();
  const helpId = useId();
  const clipId = useId().replace(/:/g, '');
  const container = useRef<HTMLDivElement>(null);
  const interaction = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; end: number; pointerId: number } | null>(null);
  const [width, setWidth] = useState(840);
  const timeZone = useMarketTimeZone();
  const [view, setView] = useState<{ count: number; endTime: number | null }>({
    count: 80,
    endTime: null,
  });
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const candles = useMemo(() => normalizeChartCandles(input), [input]);
  const window = chartWindow(candles, view.count, view.endTime);
  const visible = useMemo(
    () => candles.slice(window.start, window.end),
    [candles, window.start, window.end],
  );
  const domain = useMemo(() => chartPriceDomain(visible), [visible]);
  const height = Math.max(280, Math.min(380, width * 0.48));
  const formatPrice = useMemo(
    () =>
      new Intl.NumberFormat(language, {
        maximumFractionDigits:
          domain.max >= 100
            ? 2
            : domain.max >= 1
              ? 4
              : Math.min(20, Math.max(4, 3 - Math.floor(Math.log10(domain.max)))),
      }),
    [language, domain.max],
  );
  const formatVolume = useMemo(
    () =>
      new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 }),
    [language],
  );
  const formatDate = useMemo(
    () =>
      new Intl.DateTimeFormat(language, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone,
      }),
    [language, timeZone],
  );
  const formatTick = useMemo(
    () =>
      new Intl.DateTimeFormat(
        language,
        intervalMs >= 86_400_000
          ? { month: 'short', day: 'numeric', timeZone }
          : {
              month: 'numeric',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
              timeZone,
            },
      ),
    [language, intervalMs, timeZone],
  );
  const last = candles.at(-1);
  const lastLabel = last ? formatPrice.format(last.close) : '';
  const right = Math.max(
    60,
    Math.min(
      108,
      Math.max(formatPrice.format(domain.max).length, lastLabel.length) * 6 + 14,
    ),
  );
  const left = 8;
  const plotWidth = Math.max(1, width - left - right);
  const bottom = height - 56;
  const priceBottom = bottom - 54;
  const volumeTop = priceBottom + 14;
  const slotWidth = plotWidth / Math.max(1, visible.length);
  const x = (index: number) => left + (index + 0.5) * slotWidth;
  const y = (value: number) =>
    10 + ((domain.max - value) / (domain.max - domain.min)) * (priceBottom - 10);
  const clusters = useMemo(
    () => clusterChartMarkers(visible, markers, intervalMs, plotWidth),
    [visible, markers, intervalMs, plotWidth],
  );
  const hoverIndex = hoverTime === null ? -1 : candleIndexAtTime(visible, hoverTime);
  const hovered =
    hoverIndex >= 0 && visible[hoverIndex]?.timestamp === hoverTime
      ? visible[hoverIndex]
      : null;
  const current = hovered ?? visible.at(-1);
  const currentIndex = hovered ? hoverIndex : Math.max(0, visible.length - 1);
  const zone = formatDate.resolvedOptions().timeZone;
  const tickCount = width < 480 ? 2 : 5;

  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(1, entry.contentRect.width)),
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  // A different market/interval starts with the latest candles, not another market's pan.
  useEffect(() => {
    setView({ count: 80, endTime: null });
    setHoverTime(null);
    drag.current = null;
  }, [pair, intervalMs]);

  function setEnd(end: number, count = window.count) {
    const bounded = Math.max(count, Math.min(candles.length, end));
    const endTime =
      bounded === candles.length ? null : (candles[bounded - 1]?.timestamp ?? null);
    setView((previous) =>
      previous.count === count && previous.endTime === endTime
        ? previous
        : { count, endTime },
    );
  }

  function zoom(factor: number) {
    if (!candles.length) return;
    const count = Math.min(
      candles.length,
      Math.max(12, Math.min(300, Math.round(window.count * factor))),
    );
    // Zoom toward the inspected candle; otherwise keep the current right edge anchored.
    const ratio = hovered ? (hoverIndex + 0.5) / window.count : 1;
    const anchor = window.start + ratio * window.count;
    setEnd(Math.round(anchor + (1 - ratio) * count), count);
  }
  const zoomBy = useRef(zoom);
  zoomBy.current = zoom;

  // Native wheel is passive in React, so preventDefault only works on this listener.
  useEffect(() => {
    const el = interaction.current;
    if (!el) return;
    let last = 0;
    const onWheel = (event: WheelEvent) => {
      if (!event.deltaY) return;
      event.preventDefault();
      event.stopPropagation();
      const now = performance.now();
      if (now - last < 80) return;
      last = now;
      zoomBy.current(event.deltaY < 0 ? 0.7 : 1.4);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [visible.length]);

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (drag.current) {
      const distance = event.clientX - drag.current.x;
      setEnd(drag.current.end - Math.round(distance / slotWidth));
      setHoverTime(null);
      return;
    }
    const index = Math.floor((event.clientX - bounds.left - left) / slotWidth);
    setHoverTime(index >= 0 && index < visible.length ? visible[index].timestamp : null);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !candles.length) return;
    interaction.current?.focus({ preventScroll: true });
    drag.current = { x: event.clientX, end: window.end, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current = null;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!candles.length) return;
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoom(0.7);
      return;
    }
    if (event.key === '-') {
      event.preventDefault();
      zoom(1.4);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = hovered
      ? candleIndexAtTime(candles, hovered.timestamp)
      : window.end - 1;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? candles.length - 1
          : Math.max(
              0,
              Math.min(candles.length - 1, index + (event.key === 'ArrowLeft' ? -1 : 1)),
            );
    if (next < window.start) setEnd(next + window.count);
    else if (next >= window.end) setEnd(next + 1);
    setHoverTime(candles[next].timestamp);
  }

  const selectedIndices = selectedRange
    ? visible.reduce<number[]>((indices, candle, index) => {
        if (
          candle.timestamp < selectedRange.to &&
          candle.timestamp + intervalMs > selectedRange.from
        )
          indices.push(index);
        return indices;
      }, [])
    : [];

  return (
    <div ref={container} className={cn('min-w-0', className)} aria-busy={isLoading}>
      <div className="mb-3 flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
        {current && (
          <>
            <time
              dateTime={new Date(current.timestamp).toISOString()}
              className="basis-full text-xs"
            >
              {formatDate.format(current.timestamp)}
            </time>
            {(['open', 'high', 'low', 'close', 'volume'] as const).map((field) => (
              <span key={field} className="inline-flex gap-1">
                <span>
                  {t(`markets.chart${field[0].toUpperCase()}${field.slice(1)}`)}
                </span>
                <span className="font-medium text-foreground">
                  {field === 'volume'
                    ? formatVolume.format(current[field])
                    : formatPrice.format(current[field])}
                </span>
              </span>
            ))}
          </>
        )}
      </div>
      <p id={helpId} className="sr-only">
        {t('markets.chartKeyboard')}
      </p>
      <div className="relative" style={{ height }}>
        {visible.length ? (
          <>
            <div
              ref={interaction}
              role="slider"
              tabIndex={0}
              aria-label={`${pair} ${t('markets.chart')}`.trim()}
              aria-describedby={helpId}
              aria-orientation="horizontal"
              aria-valuemin={1}
              aria-valuemax={Math.max(1, candles.length)}
              aria-valuenow={window.start + currentIndex + 1}
              aria-valuetext={
                current
                  ? `${formatDate.format(current.timestamp)}, ${t('markets.chartClose')} ${formatPrice.format(current.close)} ${quote}`
                  : undefined
              }
              onKeyDown={onKeyDown}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onLostPointerCapture={() => {
                drag.current = null;
              }}
              onPointerLeave={() => {
                if (!drag.current) setHoverTime(null);
              }}
              onBlur={() => setHoverTime(null)}
              className="h-full cursor-crosshair touch-pan-y rounded-md outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
            >
              <svg
                width="100%"
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                aria-hidden="true"
                className="overflow-visible"
              >
                <defs>
                  <clipPath id={clipId}>
                    <rect x={left} y={0} width={plotWidth} height={bottom + 1} />
                  </clipPath>
                </defs>
                {Array.from({ length: 5 }, (_, index) => {
                  const value = domain.max - (index / 4) * (domain.max - domain.min);
                  return (
                    <g key={index}>
                      <line
                        x1={left}
                        x2={left + plotWidth}
                        y1={y(value)}
                        y2={y(value)}
                        stroke="currentColor"
                        className="text-border"
                      />
                      <text
                        x={left + plotWidth + 7}
                        y={y(value) + 3}
                        fill="currentColor"
                        className="fill-muted-foreground text-[10px] tabular-nums"
                      >
                        {formatPrice.format(value)}
                      </text>
                    </g>
                  );
                })}
                <g clipPath={`url(#${clipId})`}>
                  {selectedIndices.length > 0 && (
                    <rect
                      x={left + selectedIndices[0] * slotWidth}
                      y={10}
                      width={
                        (selectedIndices.at(-1)! - selectedIndices[0] + 1) * slotWidth
                      }
                      height={bottom - 10}
                      fill="var(--bui-brand)"
                      opacity={0.1}
                    />
                  )}
                  <CandlePlot
                    candles={visible}
                    mode={mode}
                    left={left}
                    plotWidth={plotWidth}
                    domain={domain}
                    priceBottom={priceBottom}
                    volumeTop={volumeTop}
                    bottom={bottom}
                  />
                  {hovered && (
                    <>
                      <line
                        x1={x(hoverIndex)}
                        x2={x(hoverIndex)}
                        y1={10}
                        y2={bottom}
                        stroke="currentColor"
                        strokeDasharray="3 4"
                        className="text-muted-foreground/60"
                      />
                      <line
                        x1={left}
                        x2={left + plotWidth}
                        y1={y(hovered.close)}
                        y2={y(hovered.close)}
                        stroke="currentColor"
                        strokeDasharray="3 4"
                        className="text-muted-foreground/60"
                      />
                      <circle
                        cx={x(hoverIndex)}
                        cy={y(hovered.close)}
                        r={3}
                        fill="currentColor"
                        className="text-foreground"
                      />
                    </>
                  )}
                </g>
                {last && (
                  <LastPriceHighlight
                    candle={last}
                    left={left}
                    plotWidth={plotWidth}
                    right={right}
                    y={y}
                    domain={domain}
                    label={lastLabel}
                  />
                )}
                {Array.from(
                  new Set(
                    Array.from({ length: tickCount }, (_, index) =>
                      Math.round((index / (tickCount - 1)) * (visible.length - 1)),
                    ),
                  ),
                ).map((index) => (
                  <text
                    key={index}
                    x={x(index)}
                    y={bottom + 17}
                    textAnchor={
                      index === 0
                        ? 'start'
                        : index === visible.length - 1
                          ? 'end'
                          : 'middle'
                    }
                    fill="currentColor"
                    className="fill-muted-foreground text-[10px] tabular-nums"
                  >
                    {formatTick.format(visible[index].timestamp)}
                  </text>
                ))}
              </svg>
            </div>
            {onSelectRange &&
              clusters.map((cluster) => (
                <button
                  key={cluster.from}
                  type="button"
                  onClick={() =>
                    onSelectRange({
                      from: cluster.from,
                      to: cluster.to,
                      markerIds: cluster.markerIds,
                    })
                  }
                  aria-label={t('markets.chartMarker', {
                    time: formatDate.formatRange(
                      new Date(cluster.from),
                      new Date(cluster.to),
                    ),
                    count: cluster.markerIds.length,
                  })}
                  aria-pressed={
                    !!selectedRange &&
                    selectedRange.from === cluster.from &&
                    selectedRange.to === cluster.to
                  }
                  className="aria-pressed:border-primary aria-pressed:text-primary absolute flex h-6 -translate-x-1/2 items-center gap-1 rounded-md border border-border bg-background px-1.5 text-[10px] text-muted-foreground tabular-nums outline-none hover:border-foreground/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  style={{
                    left: Math.max(
                      20,
                      Math.min(left + plotWidth - 20, left + cluster.center * slotWidth),
                    ),
                    top: bottom + 28,
                  }}
                >
                  <MessageSquare className="size-3" aria-hidden="true" />
                  {cluster.markerIds.length}
                </button>
              ))}
          </>
        ) : (
          <div
            role="status"
            className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground"
          >
            {isLoading && <ButtonSpinner className="size-4 animate-spin" />}
            {t(isLoading ? 'markets.chartLoading' : 'markets.chartEmpty')}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-sm bg-positive" />
            {t('markets.chartRising')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-sm bg-negative" />
            {t('markets.chartFalling')}
          </span>
          <span>{t('markets.chartTimeZone', { zone })}</span>
        </div>
        <div className="flex items-center gap-0.5">
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={t('markets.chartEarlier')}
            onClick={() => setEnd(window.end - Math.max(1, Math.floor(window.count / 3)))}
            disabled={!visible.length || window.start === 0}
          >
            <ChevronLeft />
          </Button>
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={t('markets.chartLater')}
            onClick={() => setEnd(window.end + Math.max(1, Math.floor(window.count / 3)))}
            disabled={!visible.length || window.end === candles.length}
          >
            <ChevronRight />
          </Button>
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={t('markets.chartZoomOut')}
            onClick={() => zoom(1.4)}
            disabled={!visible.length || window.count >= Math.min(300, candles.length)}
          >
            <Minus />
          </Button>
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={t('markets.chartZoomIn')}
            onClick={() => zoom(0.7)}
            disabled={window.count <= 12}
          >
            <Plus />
          </Button>
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            onClick={() => {
              setView({ count: 80, endTime: null });
              setHoverTime(null);
            }}
            disabled={!visible.length}
          >
            {t('markets.chartReset')}
          </Button>
        </div>
      </div>
      {onSelectRange && markers.length > 0 && (
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          {t('markets.chartHint')}
        </p>
      )}
    </div>
  );
});
