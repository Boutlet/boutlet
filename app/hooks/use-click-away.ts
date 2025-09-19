import { useEffect } from 'react';

export const useClickAway = <T extends HTMLElement>(
  ref: React.RefObject<T>,
  onClickAway: () => void,
) => {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handler = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClickAway();
      }
    };

    document.addEventListener('pointerdown', handler);
    return () => {
      document.removeEventListener('pointerdown', handler);
    };
  }, [ref, onClickAway]);
};
