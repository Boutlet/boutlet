import { type RefObject, useEffect, useRef } from 'react';

import { useRootScrollStore } from '~/stores/use-root-scroll-store';

/** Errors pause automatic pagination. An explicit retry resumes it after success. */
export function useInfiniteListSentinel({
  enabled,
  loadMore,
}: {
  enabled: boolean;
  loadMore: () => Promise<unknown>;
}): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  const root = useRootScrollStore((state) => state.rootEl);
  useEffect(() => {
    const element = ref.current;
    if (!root || !element || !enabled || typeof IntersectionObserver === 'undefined')
      return;
    let requested = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || requested) return;
        requested = true;
        void loadMore().catch(() => {
          /* The query renders the retry state. */
        });
      },
      { root, rootMargin: '0px 0px 400px 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [root, enabled, loadMore]);
  return ref;
}
