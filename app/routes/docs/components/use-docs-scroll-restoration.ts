import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

import { scrollDocsToAnchor } from './docs-scroll';

export function useDocsScrollRestoration() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previousRoute = useRef<{ pathname: string; search: string } | null>(null);

  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  useLayoutEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    const sameDocument =
      previousRoute.current?.pathname === location.pathname &&
      previousRoute.current.search === location.search;
    previousRoute.current = { pathname: location.pathname, search: location.search };
    const storageKey = `boutlet:docs-scroll:${location.key}:${location.pathname}${location.search}${location.hash}`;
    let anchor: HTMLElement | null = null;
    try {
      const target = location.hash
        ? document.getElementById(decodeURIComponent(location.hash.slice(1)))
        : null;
      if (target && root.contains(target)) anchor = target;
    } catch {
      /* Invalid URL fragments have no target. */
    }
    let saved: number | undefined;
    try {
      const value = sessionStorage.getItem(storageKey);
      if (value !== null && value.trim() !== '') {
        const position = Number(value);
        if (Number.isFinite(position) && position >= 0) saved = position;
      }
    } catch {
      /* Documents remain usable without session storage. */
    }
    let initialized = false;
    let lastPosition: number | undefined;
    const persist = () => {
      if (lastPosition === undefined) return;
      try {
        sessionStorage.setItem(storageKey, String(lastPosition));
      } catch {
        /* Storage may be disabled or full. */
      }
    };
    const save = () => {
      if (!initialized) return;
      lastPosition = root.scrollTop;
      persist();
    };
    const frame = requestAnimationFrame(() => {
      if (navigationType === 'POP' && saved !== undefined)
        root.scrollTo({ top: saved, behavior: 'instant' });
      else if (anchor)
        scrollDocsToAnchor(
          root,
          anchor,
          sameDocument && navigationType !== 'POP' ? 'smooth' : 'instant',
        );
      else root.scrollTo({ top: 0, behavior: 'instant' });
      initialized = true;
      save();
    });
    root.addEventListener('scroll', save, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      cancelAnimationFrame(frame);
      // Child route replacement can already have clamped the shared root's position.
      persist();
      // The scroll root is shared with other routes; stop only our own motion.
      if (initialized) root.scrollTo({ top: root.scrollTop, behavior: 'instant' });
      root.removeEventListener('scroll', save);
      window.removeEventListener('pagehide', save);
    };
  }, [location.key, location.pathname, location.search, location.hash, navigationType]);
}
