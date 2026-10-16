import { type RefObject, useEffect, useState } from 'react';

import type { CompiledDoc } from '~/lib/docs/types';

export function findActiveDocsHeading(
  headings: { id: string; top: number }[],
  viewport: { top: number; bottom: number; atEnd: boolean },
): string | null {
  if (viewport.bottom <= viewport.top) return null;
  let activeId: string | null = null;
  for (const heading of headings) {
    if (viewport.atEnd ? heading.top >= viewport.bottom : heading.top > viewport.top + 1)
      break;
    activeId = heading.id;
  }
  return activeId;
}

export function useDocsActiveHeading(
  toc: CompiledDoc['toc'],
  contentRef: RefObject<HTMLElement | null>,
) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const content = contentRef.current;
    const root = document.getElementById('root');
    if (!content || !root) return;
    const headings = toc.flatMap(({ id }) => {
      const element = document.getElementById(id);
      return element && content.contains(element) ? [{ id, element }] : [];
    });
    if (headings.length === 0) return;
    const header = content.closest('[data-docs-workspace]')?.querySelector('header');
    let frame = 0;
    const update = () => {
      frame = 0;
      const rootTop = root.getBoundingClientRect().top + root.clientTop;
      const bottom = rootTop + root.clientHeight;
      const anchorOffset =
        parseFloat(getComputedStyle(headings[0].element).scrollMarginTop) || 0;
      const headerBottom = header?.getBoundingClientRect().bottom ?? rootTop;
      const top = Math.max(rootTop + anchorOffset, headerBottom + 16);
      const positions = headings.flatMap(({ id, element }) =>
        element.getClientRects().length > 0
          ? [{ id, top: element.getBoundingClientRect().top }]
          : [],
      );
      setActiveId(
        findActiveDocsHeading(positions, {
          top,
          bottom,
          // Short final sections cannot always reach the normal reading line.
          atEnd:
            root.scrollTop > 0 &&
            root.scrollTop + root.clientHeight >= root.scrollHeight - 2,
        }),
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    resizeObserver?.observe(root);
    resizeObserver?.observe(content);
    if (content.parentElement) resizeObserver?.observe(content.parentElement);
    if (header) resizeObserver?.observe(header);
    root.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('hashchange', schedule);
    content.addEventListener('load', schedule, true);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      root.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('hashchange', schedule);
      content.removeEventListener('load', schedule, true);
    };
  }, [toc, contentRef]);

  return toc.some((heading) => heading.id === activeId) ? activeId : null;
}
