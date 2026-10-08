import type { TablePaginationSummary } from './table';

export type TablePageItem = number | 'start-ellipsis' | 'end-ellipsis';

function positiveInteger(value: number, fallback = 1) {
  return Number.isFinite(value) ? Math.max(1, Math.trunc(value)) : fallback;
}

/** Keeps empty collections on page one with a zero item range. */
export function getTablePaginationState({
  page,
  pageSize,
  totalItems,
}: {
  page: number;
  pageSize: number;
  totalItems: number;
}): TablePaginationSummary & { pageSize: number } {
  const size = positiveInteger(pageSize);
  const count = Number.isFinite(totalItems) ? Math.max(0, Math.trunc(totalItems)) : 0;
  const totalPages = Math.max(1, Math.ceil(count / size));
  const currentPage = Math.min(totalPages, positiveInteger(page));
  return {
    page: currentPage,
    pageSize: size,
    totalPages,
    totalItems: count,
    rangeStart: count === 0 ? 0 : (currentPage - 1) * size + 1,
    rangeEnd: Math.min(count, currentPage * size),
  };
}

/** A bounded seven-item window includes the first, current, and last pages. */
export function getTablePageItems(totalPages: number, page: number): TablePageItem[] {
  const count = positiveInteger(totalPages);
  const current = Math.min(count, positiveInteger(page));
  if (count <= 7) return Array.from({ length: count }, (_, index) => index + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, 'end-ellipsis', count];
  if (current >= count - 3)
    return [1, 'start-ellipsis', count - 4, count - 3, count - 2, count - 1, count];
  return [1, 'start-ellipsis', current - 1, current, current + 1, 'end-ellipsis', count];
}
