/** Use the same reading line for anchor navigation and active section tracking. */
export function getDocsReadingTop(root: HTMLElement, anchor: HTMLElement) {
  const rootTop = root.getBoundingClientRect().top + root.clientTop;
  const anchorOffset = parseFloat(getComputedStyle(anchor).scrollMarginTop) || 0;
  const header = anchor.closest('[data-docs-workspace]')?.querySelector('header');
  const headerBottom = header?.getBoundingClientRect().bottom ?? rootTop;
  return Math.max(rootTop + anchorOffset, headerBottom + 16);
}

export function scrollDocsToAnchor(
  root: HTMLElement,
  anchor: HTMLElement,
  behavior: ScrollBehavior,
) {
  const top =
    root.scrollTop + anchor.getBoundingClientRect().top - getDocsReadingTop(root, anchor);
  const reducedMotion =
    behavior === 'smooth' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.scrollTo({
    top: Math.max(0, Math.min(top, root.scrollHeight - root.clientHeight)),
    behavior: reducedMotion ? 'instant' : behavior,
  });
}
