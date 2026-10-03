import { defaultRangeExtractor, type Range } from '@tanstack/react-virtual';

/** Resolve retained rows by key so append/reorder/removal never pins a different item. */
export function getMountedMasonryIndexes(
  range: Range,
  indices: ReadonlyMap<string, number>,
  retainedKeys: Iterable<string>,
  focusedKey: string | null,
) {
  const indexes = new Set(defaultRangeExtractor(range));
  for (const key of retainedKeys) {
    const index = indices.get(key);
    if (index !== undefined) indexes.add(index);
  }
  const focusedIndex = focusedKey === null ? undefined : indices.get(focusedKey);
  if (focusedIndex !== undefined) indexes.add(focusedIndex);
  return [...indexes].sort((a, b) => a - b);
}
