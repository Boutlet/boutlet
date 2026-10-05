/** Track the original back toolbar slot, including a zero-height mobile anchor. */
export function observeHeaderBackAnchor(
  root: HTMLElement,
  anchor: HTMLElement,
  onChange: (above: boolean) => void,
): () => void {
  let active = true;
  let previous: boolean | undefined;
  const measure = () => {
    if (!active) return;
    const above =
      anchor.getBoundingClientRect().bottom <=
      root.getBoundingClientRect().top + root.clientTop;
    if (above === previous) return;
    previous = above;
    onChange(above);
  };

  measure();
  const intersection =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(measure, { root, threshold: 0 });
  intersection?.observe(anchor);
  // A root scroll listener is needed only when intersection observation is unavailable.
  if (!intersection) root.addEventListener('scroll', measure, { passive: true });

  const resize =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  resize?.observe(root);
  resize?.observe(anchor);

  return () => {
    if (!active) return;
    active = false;
    intersection?.disconnect();
    resize?.disconnect();
    if (!intersection) root.removeEventListener('scroll', measure);
  };
}
