import { defaultRangeExtractor, type Range } from '@tanstack/react-virtual';

export type MasonryPreloadRange = {
  measurements: readonly { start: number; end: number }[];
  scrollOffset: number;
  viewportHeight: number;
  viewportMultiplier: number;
  maxExtraItems: number;
  restoring?: boolean;
};

/** Warm nearby DOM within a pixel horizon without mounting the entire loaded feed. */
function preloadIndexes(
  range: Range,
  options: MasonryPreloadRange,
  ordinary: Set<number>,
) {
  const { measurements, scrollOffset, viewportHeight, viewportMultiplier, restoring } =
    options;
  const budget = Math.min(48, Math.max(0, Math.floor(options.maxExtraItems)));
  if (
    restoring ||
    !Number.isFinite(budget) ||
    !budget ||
    !Number.isFinite(scrollOffset) ||
    !Number.isFinite(viewportHeight) ||
    viewportHeight <= 0 ||
    !Number.isFinite(viewportMultiplier) ||
    viewportMultiplier <= 0
  )
    return [];
  const bottom = scrollOffset + viewportHeight;
  const distance = viewportHeight * Math.min(4, viewportMultiplier);
  const candidates: { index: number; distance: number }[] = [];
  // Lane assignments are stable, but source-order starts need not be sorted
  // after measurement. Inspect a bounded neighborhood, never binary-search the
  // mixed lanes or scan every previously loaded post on a scroll range change.
  const scan = budget * 4;
  const start = Math.max(0, range.startIndex - scan);
  const end = Math.min(range.count - 1, range.endIndex + scan);
  for (let index = start; index <= end; index++) {
    if (ordinary.has(index)) continue;
    const item = measurements[index];
    if (!item || !Number.isFinite(item.start) || !Number.isFinite(item.end)) continue;
    const gap = Math.max(0, item.start - bottom, scrollOffset - item.end);
    if (gap <= distance) candidates.push({ index, distance: gap });
  }
  return candidates
    .sort((left, right) => left.distance - right.distance || left.index - right.index)
    .slice(0, budget)
    .map(({ index }) => index);
}

/** Resolve retained rows by key so append/reorder/removal never pins a different item. */
export function getMountedMasonryIndexes(
  range: Range,
  indices: ReadonlyMap<string, number>,
  retainedKeys: Iterable<string>,
  focusedKey: string | null,
  preload?: MasonryPreloadRange,
) {
  const indexes = new Set(defaultRangeExtractor(range));
  if (preload)
    for (const index of preloadIndexes(range, preload, indexes)) indexes.add(index);
  for (const key of retainedKeys) {
    const index = indices.get(key);
    if (index !== undefined) indexes.add(index);
  }
  const focusedIndex = focusedKey === null ? undefined : indices.get(focusedKey);
  if (focusedIndex !== undefined) indexes.add(focusedIndex);
  return [...indexes].sort((a, b) => a - b);
}
