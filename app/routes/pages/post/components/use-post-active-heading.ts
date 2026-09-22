import { type RefObject, useEffect, useState } from 'react';

import { findActivePostHeading, type PostOutlineEntry } from '~/lib/posts/post-outline';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

export function usePostActiveHeading(
  entries: PostOutlineEntry[],
  contentRef: RefObject<HTMLDivElement | null>,
) {
  const root = useRootScrollStore((state) => state.rootEl);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);

  useEffect(() => {
    // The content ref also contains comments. Observe only the post's own document.
    const content = contentRef.current;
    const body = content?.querySelector<HTMLElement>('[data-slot="post-document"]');
    if (!root || !content || !body || entries.length === 0) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const top = root.getBoundingClientRect().top + root.clientTop;
      const headings = entries.flatMap((entry) => {
        const heading = body.querySelector<HTMLElement>(
          `[data-post-block-id="${CSS.escape(entry.blockId)}"] #${CSS.escape(entry.anchorId)}`,
        );
        if (!heading || heading.getClientRects().length === 0) return [];
        const bounds = heading.getBoundingClientRect();
        return [{ blockId: entry.blockId, top: bounds.top, bottom: bounds.bottom }];
      });
      setActiveBlockId(
        findActivePostHeading(
          headings,
          { top, bottom: top + root.clientHeight },
          body.getBoundingClientRect().bottom,
        ),
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(root);
    resizeObserver.observe(content);
    resizeObserver.observe(body);
    const mutationObserver = new MutationObserver(schedule);
    mutationObserver.observe(body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    root.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    body.addEventListener('load', schedule, true);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      root.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      body.removeEventListener('load', schedule, true);
    };
  }, [root, entries, contentRef]);

  return entries.some((entry) => entry.blockId === activeBlockId) ? activeBlockId : null;
}
