import { type RefObject, useEffect } from 'react';
import { useLocation } from 'react-router';

import { readPaywallAnchor } from '~/lib/posts/paywall-anchor';

/** Follow the requested section once per navigation, including a delayed reader mount.
 * Observing only the main post prevents duplicate feed/dialog instances from winning. */
export function usePostPaywallAnchor(
  contentRef: RefObject<HTMLDivElement | null>,
  postId: string,
) {
  const { hash, key, pathname } = useLocation();
  useEffect(() => {
    const id = readPaywallAnchor(hash);
    const container = contentRef.current;
    if (!id || !container) return;
    let frame = 0;
    let followed = false;
    const observer = new MutationObserver(follow);
    function follow() {
      if (followed) return;
      const target = Array.from(
        container!.querySelectorAll<HTMLElement>('[data-paywall-anchor]'),
      ).find((element) => element.id === id);
      if (!target) return;
      followed = true;
      observer.disconnect();
      // List restoration runs during layout. Follow the explicit fragment afterward.
      frame = requestAnimationFrame(() => {
        if (!target.isConnected) return;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    }
    observer.observe(container, { childList: true, subtree: true });
    follow();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [contentRef, hash, key, pathname, postId]);
}
