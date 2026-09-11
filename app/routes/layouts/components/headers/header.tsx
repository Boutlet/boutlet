import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { cn } from 'tailwind-variants';

import { useDesktopQuery } from '~/hooks/use-media-query';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

const SCROLL_THRESHOLD = 4;
const HEADER_SLIDE_EASE: [number, number, number, number] = [0.25, 1, 0.5, 1];

export default function Header() {
  const { key: locationKey } = useLocation();
  const isDesktop = useDesktopQuery();
  const shouldReduceMotion = useReducedMotion();
  const rootEl = useRootScrollStore((s) => s.rootEl);
  const [visibility, setVisibility] = useState({
    visible: true,
    locationKey,
    isDesktop,
  });

  // Reveal the header on navigation or a desktop breakpoint change.
  if (visibility.locationKey !== locationKey || visibility.isDesktop !== isDesktop) {
    setVisibility({ visible: true, locationKey, isDesktop });
  }

  useEffect(() => {
    if (!rootEl || isDesktop) return;

    // Clamp Safari overscroll so bouncing at either edge cannot reverse direction.
    const getScrollTop = () =>
      Math.max(0, Math.min(rootEl.scrollTop, rootEl.scrollHeight - rootEl.clientHeight));
    let scrollAnchor = getScrollTop();

    const handleScroll = () => {
      const scrollTop = getScrollTop();
      const delta = scrollTop - scrollAnchor;
      const atTop = scrollTop <= SCROLL_THRESHOLD;

      // Keep the anchor until enough movement accumulates, including slow scrolling.
      if (!atTop && Math.abs(delta) < SCROLL_THRESHOLD) return;

      const visible = atTop || delta < 0;
      setVisibility((previous) =>
        previous.visible === visible ? previous : { ...previous, visible },
      );
      scrollAnchor = scrollTop;
    };

    rootEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => rootEl.removeEventListener('scroll', handleScroll);
  }, [rootEl, locationKey, isDesktop]);

  const headerVisible = isDesktop || visibility.visible;

  return (
    <motion.header
      initial={false}
      animate={{ y: headerVisible ? '0%' : '-100%' }}
      transition={{
        duration: isDesktop || shouldReduceMotion ? 0 : 0.2,
        ease: HEADER_SLIDE_EASE,
      }}
      inert={!headerVisible}
      className={cn(
        'sticky top-0 z-50 flex h-(--header-h) shrink-0 items-center border-b bg-background px-4 t:px-5',
        { 'pointer-events-none': !headerVisible },
      )}
    >
      Header
    </motion.header>
  );
}
