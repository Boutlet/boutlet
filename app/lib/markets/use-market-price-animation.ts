import { useLayoutEffect, useRef } from 'react';

/** Highlight live price changes without animating a new market or display currency. */
export function useMarketPriceAnimation({
  market,
  currency,
  price,
  enabled,
}: {
  market: string | undefined;
  currency: string;
  price: number | undefined;
  enabled: boolean;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const previous = useRef<{
    market: string | undefined;
    currency: string;
    price: number;
  } | null>(null);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current =
      enabled && Number.isFinite(price) && price > 0 ? { market, currency, price } : null;
    const element = ref.current;
    if (
      !previous.current ||
      !before ||
      before.market !== market ||
      before.currency !== currency ||
      before.price === price ||
      !element ||
      typeof element.animate !== 'function' ||
      document.visibilityState === 'hidden'
    )
      return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) return;

    const normal = getComputedStyle(element).color;
    const highlight =
      price > before.price ? 'var(--bui-positive)' : 'var(--bui-negative)';
    // The same positive/negative tokens as text-positive and text-negative.
    // Hold for 600ms, then fade back over 200ms. Every price change restarts it,
    // including consecutive updates with the same delta.
    const animation = element.animate(
      [
        { color: highlight, offset: 0 },
        { color: highlight, offset: 0.75, easing: 'ease-out' },
        { color: normal, offset: 1 },
      ],
      { duration: 800 },
    );
    const cleanup = () => {
      animation.onfinish = null;
      animation.cancel();
      reducedMotion.removeEventListener('change', onPreferenceChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
    const onPreferenceChange = () => {
      if (reducedMotion.matches) cleanup();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') cleanup();
    };
    animation.onfinish = cleanup;
    reducedMotion.addEventListener('change', onPreferenceChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return cleanup;
  }, [market, currency, price, enabled]);

  return ref;
}
