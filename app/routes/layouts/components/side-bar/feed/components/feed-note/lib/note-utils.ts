import { useMemo, useRef } from 'react';

// --------------------
// 3) debounce 유틸
// --------------------
export function useDebouncedCallback<T extends (...args: any[]) => void>(
  fn: T,
  delayMs: number,
) {
  const timer = useRef<number | null>(null);

  return useMemo(() => {
    return (...args: Parameters<T>) => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => fn(...args), delayMs);
    };
  }, [fn, delayMs]);
}
