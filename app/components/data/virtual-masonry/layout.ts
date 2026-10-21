export type MasonryLayoutOptions = {
  width: number;
  columns?: number;
  minColumnWidth?: number;
  maxColumns?: number;
  gap?: number;
};

const positive = (value: number, fallback: number) =>
  Number.isFinite(value) && value > 0 ? value : fallback;

/** Container width, rather than window width, determines the available lanes. */
export function getMasonryLayout({
  width,
  columns,
  minColumnWidth = 300,
  maxColumns = 3,
  gap = 16,
}: MasonryLayoutOptions) {
  const safeWidth = Math.max(0, Number.isFinite(width) ? width : 0);
  const safeGap = Math.max(0, Number.isFinite(gap) ? gap : 16);
  const minimum = positive(minColumnWidth, 300);
  const maximum = Math.max(1, Math.floor(positive(maxColumns, 3)));
  const lanes =
    columns === undefined
      ? Math.max(
          1,
          Math.min(maximum, Math.floor((safeWidth + safeGap) / (minimum + safeGap))),
        )
      : Math.max(1, Math.floor(positive(columns, 1)));
  const columnWidth = Math.max(0, (safeWidth - safeGap * (lanes - 1)) / lanes);
  return { columns: lanes, columnWidth, gap: safeGap };
}

/** Absolute origin within an element scrollport, including its top border. */
export function getMasonryScrollMargin({
  containerTop,
  scrollTop,
  scrollElementTop,
  scrollElementBorderTop,
}: {
  containerTop: number;
  scrollTop: number;
  scrollElementTop: number;
  scrollElementBorderTop: number;
}) {
  return containerTop - scrollElementTop - scrollElementBorderTop + scrollTop;
}

/**
 * Earliest loaded lane end in scrollport coordinates. Read the full virtual
 * geometry, never the mounted range: a focused/retained card or an unmounted
 * tail must not make the feed look shorter than its loaded contents.
 */
export function getMasonryLoadBoundaryOffset(
  measurements: readonly { lane: number; end: number }[],
  columns: number,
): number | null {
  if (!measurements.length) return null;
  const lanes = Math.max(1, Math.floor(positive(columns, 1)));
  const occupiedLanes = Math.min(lanes, measurements.length);
  const seen = new Set<number>();
  let boundary = Infinity;
  // The last item in each lane is its end. Most layouts need only a few tail
  // entries; stop once every nonempty lane is represented, rather than walking
  // all loaded cards on every geometry update. Single-column lists read one.
  for (let index = measurements.length - 1; index >= 0; index--) {
    const item = measurements[index];
    if (
      !item ||
      !Number.isInteger(item.lane) ||
      item.lane < 0 ||
      item.lane >= lanes ||
      !Number.isFinite(item.end) ||
      seen.has(item.lane)
    )
      continue;
    seen.add(item.lane);
    boundary = Math.min(boundary, item.end);
    if (seen.size === occupiedLanes) break;
  }
  return Number.isFinite(boundary) ? boundary : null;
}

/** CSS can choose the same bounded lane count before the client knows its width. */
export function getMasonryFallbackTemplate({
  columns,
  minColumnWidth = 300,
  maxColumns = 3,
  gap = 16,
}: Omit<MasonryLayoutOptions, 'width'>) {
  if (columns !== undefined) {
    return `repeat(${Math.max(1, Math.floor(positive(columns, 1)))}, minmax(0, 1fr))`;
  }
  const minimum = positive(minColumnWidth, 300);
  const maximum = Math.max(1, Math.floor(positive(maxColumns, 3)));
  const safeGap = Math.max(0, Number.isFinite(gap) ? gap : 16);
  return `repeat(auto-fit, minmax(min(100%, max(${minimum}px, calc((100% - ${safeGap * (maximum - 1)}px) / ${maximum}))), 1fr))`;
}
