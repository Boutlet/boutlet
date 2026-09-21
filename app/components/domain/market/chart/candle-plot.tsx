import { memo } from 'react';

import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';

const UP = 'var(--bui-positive)';
const DOWN = 'var(--bui-negative)';

/** Pointer/crosshair updates do not rebuild hundreds of static candle nodes. */
export const CandlePlot = memo(function CandlePlot({
  candles,
  mode,
  left,
  plotWidth,
  domain,
  priceBottom,
  volumeTop,
  bottom,
}: {
  candles: CommonCandle[];
  mode: 'candle' | 'line';
  left: number;
  plotWidth: number;
  domain: { min: number; max: number };
  priceBottom: number;
  volumeTop: number;
  bottom: number;
}) {
  const slot = plotWidth / candles.length;
  const candleWidth = Math.max(1, Math.min(18, slot * 0.65));
  const maxVolume = Math.max(1, ...candles.map((candle) => candle.volume));
  const x = (index: number) => left + (index + 0.5) * slot;
  const y = (value: number) =>
    10 + ((domain.max - value) / (domain.max - domain.min)) * (priceBottom - 10);
  return (
    <>
      {candles.map((candle, index) => {
        const color = candle.close >= candle.open ? UP : DOWN;
        const volumeHeight = (candle.volume / maxVolume) * (bottom - volumeTop);
        return (
          <g key={candle.timestamp}>
            <rect
              x={x(index) - candleWidth / 2}
              y={bottom - volumeHeight}
              width={candleWidth}
              height={volumeHeight}
              fill={color}
              opacity={0.28}
            />
            {mode === 'candle' && (
              <>
                <line
                  x1={x(index)}
                  x2={x(index)}
                  y1={y(candle.high)}
                  y2={y(candle.low)}
                  stroke={color}
                  strokeWidth={1}
                />
                <rect
                  x={x(index) - candleWidth / 2}
                  y={Math.min(y(candle.open), y(candle.close))}
                  width={candleWidth}
                  height={Math.max(1, Math.abs(y(candle.open) - y(candle.close)))}
                  rx={0.5}
                  fill={color}
                />
              </>
            )}
          </g>
        );
      })}
      {mode === 'line' && (
        <path
          d={candles
            .map((candle, index) => `${index ? 'L' : 'M'}${x(index)},${y(candle.close)}`)
            .join(' ')}
          fill="none"
          stroke="var(--bui-brand-text)"
          strokeWidth={1.75}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {mode === 'line' && candles.length === 1 && (
        <circle cx={x(0)} cy={y(candles[0].close)} r={3} fill="var(--bui-brand-text)" />
      )}
    </>
  );
});
