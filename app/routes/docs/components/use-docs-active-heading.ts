import { type RefObject, useEffect, useState } from 'react';

import type { CompiledDoc } from '~/lib/docs/types';

import { getDocsReadingTop } from './docs-scroll';

const HEADING_PROXIMITY_PX = 16;

export function findActiveDocsHeading(
  headings: { id: string; top: number }[],
  viewport: { top: number; bottom: number; atEnd: boolean },
): string | null {
  if (viewport.bottom <= viewport.top) return null;
  let activeId: string | null = null;
  for (const heading of headings) {
    if (heading.top >= viewport.bottom) break;
    if (!viewport.atEnd && heading.top > viewport.top + HEADING_PROXIMITY_PX) break;
    activeId = heading.id;
  }
  return activeId;
}

export function readActiveDocsHeading(
  root: HTMLElement,
  content: HTMLElement,
  toc: CompiledDoc['toc'],
) {
  // HTML fragments may be replaced while the same TOC remains mounted.
  const positions = toc.flatMap(({ id }) => {
    const element = content.ownerDocument.getElementById(id);
    if (!element || !content.contains(element)) return [];
    const rect = element.getClientRects()[0];
    return rect ? [{ id, element, top: rect.top }] : [];
  });
  if (!positions.length) return null;

  return findActiveDocsHeading(positions, {
    top: getDocsReadingTop(root, positions[0].element),
    bottom: root.getBoundingClientRect().top + root.clientTop + root.clientHeight,
    // Short final sections cannot always reach the normal reading line.
    atEnd:
      root.scrollTop > 0 && root.scrollTop + root.clientHeight >= root.scrollHeight - 2,
  });
}

export function useDocsActiveHeading(
  toc: CompiledDoc['toc'],
  contentRef: RefObject<HTMLElement | null>,
) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const content = contentRef.current;
    const root = document.getElementById('root');
    if (!content || !root || !toc.length) return;
    const header = content.closest('[data-docs-workspace]')?.querySelector('header');
    let frame = 0;
    const update = () => {
      frame = 0;
      setActiveId(readActiveDocsHeading(root, content, toc));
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
