import { type RefObject, useEffect } from 'react';

interface UseClickAwayOptions {
  ignoreEvent?: (event: MouseEvent) => boolean;
}

export const useClickAway = <T extends HTMLElement>(
  ref: RefObject<T>,
  onClickAway: () => void,
  options?: UseClickAwayOptions,
) => {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handler = (event: MouseEvent) => {
      if (options?.ignoreEvent?.(event)) return;
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClickAway();
      }
    };

    document.addEventListener('pointerdown', handler);
    return () => {
      document.removeEventListener('pointerdown', handler);
    };
  }, [options, ref, onClickAway]);
};
