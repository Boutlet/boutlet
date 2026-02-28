import * as React from 'react';

import { cn } from '~/lib/utils';

const STAR_PATH =
  'M15.3666 3.06C15.4251 2.94195 15.5153 2.84258 15.6272 2.7731C15.7392 2.70362 15.8683 2.66681 16 2.66681C16.1317 2.66681 16.2608 2.70362 16.3727 2.7731C16.4846 2.84258 16.5749 2.94195 16.6333 3.06L19.7133 9.29867C19.9159 9.7095 20.2154 10.0649 20.5858 10.3344C20.9563 10.6038 21.3867 10.7791 21.84 10.8453L28.728 11.8533C28.8585 11.8722 28.9811 11.9273 29.082 12.0123C29.1828 12.0972 29.2579 12.2087 29.2987 12.3341C29.3395 12.4596 29.3443 12.5939 29.3128 12.7219C29.2812 12.85 29.2144 12.9666 29.12 13.0587L24.1386 17.9093C23.8099 18.2293 23.5639 18.6244 23.4219 19.0607C23.28 19.4969 23.2464 19.9612 23.324 20.4133L24.5 27.2667C24.523 27.3971 24.5089 27.5314 24.4593 27.6542C24.4097 27.7771 24.3266 27.8835 24.2194 27.9613C24.1122 28.0392 23.9853 28.0853 23.8531 28.0945C23.721 28.1037 23.5889 28.0756 23.472 28.0133L17.3146 24.776C16.909 24.5627 16.4576 24.4513 15.9993 24.4513C15.541 24.4513 15.0896 24.5627 14.684 24.776L8.52798 28.0133C8.41109 28.0752 8.27918 28.1031 8.14725 28.0937C8.01532 28.0843 7.88867 28.0381 7.78171 27.9603C7.67474 27.8825 7.59176 27.7763 7.54219 27.6536C7.49262 27.531 7.47846 27.3969 7.50131 27.2667L8.67598 20.4147C8.75381 19.9623 8.7203 19.4978 8.57836 19.0613C8.43642 18.6248 8.19031 18.2294 7.86131 17.9093L2.87998 13.06C2.78477 12.968 2.7173 12.8512 2.68526 12.7228C2.65322 12.5943 2.65789 12.4595 2.69875 12.3336C2.73961 12.2077 2.815 12.0958 2.91635 12.0106C3.01769 11.9255 3.14092 11.8705 3.27198 11.852L10.1586 10.8453C10.6124 10.7796 11.0433 10.6044 11.4143 10.3349C11.7853 10.0655 12.0851 9.70983 12.288 9.29867L15.3666 3.06Z';

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const scoreToStars = (score0to100: number) => clamp(score0to100 / 20, 0, 5);

export type StarMeterProps = {
  fraction: number; // 0..1
  size?: number; // px
  strokeWidth?: number; // stroke width in viewBox units
  fillClassName?: string; // ex) "text-yellow-400"
  outlineClassName?: string; // ex) "text-gray-400"
  unfilledStyle?: 'outline' | 'solid';
  unfilledFillClassName?: string; // solid일 때 unfilled fill 색
  className?: string;
  style?: React.CSSProperties;
};

export function StarMeter({
  fraction,
  size = 20,
  strokeWidth = 2.66667,
  fillClassName = 'text-yellow-400',
  outlineClassName = 'text-gray-400',
  unfilledStyle = 'solid',
  unfilledFillClassName,
  className,
  style,
}: StarMeterProps) {
  const id = React.useId();
  const f = clamp(fraction, 0, 1);

  // viewBox: 0..32
  const fillW = 32 * f;
  const outlineX = fillW;
  const outlineW = 32 - fillW;

  const clipFillId = `star-fill-${id}`;
  const clipOutlineId = `star-outline-${id}`;

  const unfilledFillCls = unfilledFillClassName ?? outlineClassName;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ width: size, height: size, ...style }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipFillId} clipPathUnits="userSpaceOnUse">
          <rect x="0" y="0" width={fillW} height="32" />
        </clipPath>

        <clipPath id={clipOutlineId} clipPathUnits="userSpaceOnUse">
          <rect x={outlineX} y="0" width={outlineW} height="32" />
        </clipPath>
      </defs>

      {/* Filled interior */}
      {fillW > 0 && (
        <path
          d={STAR_PATH}
          fill="currentColor"
          className={fillClassName}
          clipPath={`url(#${clipFillId})`}
        />
      )}

      {/* Filled outline (yellow stroke) */}
      {fillW > 0 && (
        <path
          d={STAR_PATH}
          fill="none"
          stroke="currentColor"
          className={fillClassName}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          clipPath={`url(#${clipFillId})`}
        />
      )}

      {/* Unfilled interior (solid mode only) */}
      {outlineW > 0 && unfilledStyle === 'solid' && (
        <path
          d={STAR_PATH}
          fill="currentColor"
          className={unfilledFillCls}
          clipPath={`url(#${clipOutlineId})`}
        />
      )}

      {/* Unfilled outline (always) */}
      {outlineW > 0 && (
        <path
          d={STAR_PATH}
          fill="none"
          stroke="currentColor"
          className={outlineClassName}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          clipPath={`url(#${clipOutlineId})`}
        />
      )}
    </svg>
  );
}

export type StarRatingProps = {
  score: number; // 0..100
  maxStars?: number; // default 5
  size?: number; // px per star
  valueDigits?: number; // default 1
  className?: string;
  outlineClassName?: string;
  fillClassName?: string;
  unfilledStyle?: 'outline' | 'solid';
  unfilledFillClassName?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
};

export function StarRating({
  score,
  maxStars = 5,
  size = 20,
  valueDigits = 1,
  className,
  outlineClassName,
  fillClassName,
  unfilledStyle = 'solid',
  unfilledFillClassName,
  style,
  ariaLabel,
}: StarRatingProps) {
  const stars = clamp(scoreToStars(score), 0, maxStars);

  const label = ariaLabel ?? `Rating ${stars.toFixed(valueDigits)} out of ${maxStars}`;

  return (
    <div
      role="img"
      aria-label={label}
      className={cn('inline-flex items-center gap-0.5', className)}
      style={style}
    >
      {Array.from({ length: maxStars }).map((_, i) => {
        const fraction = clamp(stars - i, 0, 1); // 0..1 per star
        return (
          <StarMeter
            key={i}
            fraction={fraction}
            size={size}
            outlineClassName={outlineClassName}
            fillClassName={fillClassName}
            unfilledStyle={unfilledStyle}
            unfilledFillClassName={unfilledFillClassName}
          />
        );
      })}
    </div>
  );
}
