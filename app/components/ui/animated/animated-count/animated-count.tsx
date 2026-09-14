import { type ComponentPropsWithoutRef, memo, useLayoutEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';

import { getRollingCountParts } from './rolling-digits';

type AnimatedCountProps = Omit<ComponentPropsWithoutRef<'span'>, 'children'> & {
  value: number;
  /** Use ASCII digits and a decimal point, e.g. 2.4k. */
  formatValue?: (value: number) => string;
  hideZero?: boolean;
};

const LINE_HEIGHT = 1.25;
const formatInteger = (value: number) => String(value);

/** A count that rolls only on updates, including across a carry or borrow. */
export const AnimatedCount = memo(function AnimatedCount({
  value,
  formatValue = formatInteger,
  hideZero = false,
  className,
  style,
  ...props
}: AnimatedCountProps) {
  const count = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const text = formatValue(count);
  const hidden = hideZero && count === 0;
  const labelRef = useRef<HTMLSpanElement>(null);
  const overlayRef = useRef<HTMLSpanElement>(null);
  const previous = useRef<{ count: number; text: string } | null>(null);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { count, text };
    const label = labelRef.current;
    const overlay = overlayRef.current;

    // SSR, hydration and virtualized remounts show the current value immediately.
    if (
      !before ||
      before.text === text ||
      before.count === count ||
      hidden ||
      !label ||
      !overlay ||
      typeof overlay.animate !== 'function' ||
      document.visibilityState === 'hidden'
    )
      return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) return;

    const direction = count > before.count ? 1 : -1;
    const parts = getRollingCountParts(before.text, text, direction);
    if (!parts.some((part) => part.digits)) return;

    const animations: Animation[] = [];
    const tracks: { element: HTMLSpanElement; from: string; to: string }[] = [];
    let stopped = false;
    const cleanup = () => {
      if (stopped) return;
      stopped = true;
      reducedMotion.removeEventListener('change', onMotionPreferenceChange);
      for (const animation of animations) {
        animation.onfinish = null;
        animation.cancel();
      }
      overlay.replaceChildren();
      label.style.removeProperty('opacity');
    };
    const onMotionPreferenceChange = () => {
      if (reducedMotion.matches) cleanup();
    };

    // React owns the static label; only this effect owns the empty overlay.
    // Temporary digit tracks never change the counter's measured height.
    for (const part of parts) {
      const cell = document.createElement('span');
      cell.style.flex = 'none';
      if (!part.digits) {
        cell.textContent = part.text;
      } else {
        cell.style.width = '1ch';
        const track = document.createElement('span');
        track.style.display = 'block';
        const digits = direction === 1 ? part.digits : [...part.digits].reverse();
        for (const digit of digits) {
          const row = document.createElement('span');
          row.textContent = digit;
          row.style.display = 'block';
          row.style.height = `${LINE_HEIGHT}em`;
          track.append(row);
        }
        const offset = `translateY(-${(digits.length - 1) * LINE_HEIGHT}em)`;
        const from = direction === 1 ? 'translateY(0)' : offset;
        const to = direction === 1 ? offset : 'translateY(0)';
        track.style.transform = to;
        cell.append(track);
        tracks.push({ element: track, from, to });
      }
      overlay.append(cell);
    }

    label.style.opacity = '0';
    reducedMotion.addEventListener('change', onMotionPreferenceChange);
    let remaining = tracks.length;
    for (const { element, from, to } of tracks) {
      const animation = element.animate([{ transform: from }, { transform: to }], {
        duration: 400,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      });
      animation.onfinish = () => {
        if (--remaining === 0) cleanup();
      };
      animations.push(animation);
    }

    // A newer value replaces the old animation; no queued timers or frame renders.
    return cleanup;
  }, [count, text, hidden]);

  return (
    <span
      {...props}
      data-slot="animated-count"
      // Keep digit tracks aligned even when the surrounding typography changes.
      style={{ ...style, lineHeight: LINE_HEIGHT, letterSpacing: 0 }}
      className={cn(
        'relative inline-block shrink-0 whitespace-nowrap tabular-nums',
        className,
        hidden && 'hidden',
      )}
    >
      <span ref={labelRef}>{text}</span>
      <span
        ref={overlayRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex overflow-hidden"
      />
    </span>
  );
});
