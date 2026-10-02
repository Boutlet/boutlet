/**
 * Preserve one snap per slide while keeping the track inside its edges.
 * Embla containment can merge snaps, so edge alignment supplies its own offsets.
 */
export function edgeAlignedOffset({
  viewSize,
  slideSize,
  slideStart,
  contentSize,
  index,
  count,
}: {
  viewSize: number;
  slideSize: number;
  slideStart: number;
  contentSize: number;
  index: number;
  count: number;
}): number {
  if (count <= 1) return (viewSize - slideSize) / 2;
  // A track that already fits stays at the start; identical snaps retain selection.
  if (contentSize <= viewSize) return slideStart;

  const end = viewSize - contentSize;
  const centered = (viewSize - slideSize) / 2 - slideStart;
  const snap = index === 0 ? 0 : index === count - 1 ? end : centered;
  return slideStart + Math.max(end, Math.min(0, snap));
}
