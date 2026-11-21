import type { OutletFilters } from './outlet.types';

/** Shared URL parsing for the HTML loader and filter controls. */
export function readOutletFilters(
  params: URLSearchParams,
  library = false,
): OutletFilters {
  const type = params.get('type') ?? 'all';
  const category = params.get('category') || 'all';
  const sort = library ? 'latest' : params.get('sort') || 'rank';
  const maxPrice = params.get('maxPrice') || '';
  const q = (params.get('q') || '').trim();
  if (
    !['all', 'section', 'service'].includes(type) ||
    q.length > 120 ||
    !['all', 'crypto', 'finance', 'ai', 'society'].includes(category) ||
    !['rank', 'latest', 'price-asc', 'price-desc', 'sales'].includes(sort) ||
    (maxPrice && !/^\d{1,12}(?:\.\d{1,18})?$/.test(maxPrice)) ||
    (params.has('hideOwned') &&
      !['true', 'false', '1', '0'].includes(params.get('hideOwned')!)) ||
    (params.get('cursor')?.length ?? 0) > 4096
  )
    throw new Error('Invalid Outlet filters');
  return {
    type: type as OutletFilters['type'],
    q,
    category: category as OutletFilters['category'],
    maxPrice,
    sort: sort as OutletFilters['sort'],
    hideOwned: ['true', '1'].includes(params.get('hideOwned') ?? ''),
  };
}

export function outletQueryParams(filters: OutletFilters, cursor?: string | null) {
  const params = new URLSearchParams();
  if (filters.type && filters.type !== 'all') params.set('type', filters.type);
  if (filters.q) params.set('q', filters.q);
  if (filters.category !== 'all') params.set('category', filters.category);
  if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
  if (filters.sort !== 'rank') params.set('sort', filters.sort);
  if (filters.hideOwned) params.set('hideOwned', 'true');
  if (cursor) params.set('cursor', cursor);
  return params;
}
