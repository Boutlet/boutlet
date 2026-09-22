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
