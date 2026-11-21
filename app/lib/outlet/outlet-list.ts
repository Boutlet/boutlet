import { infiniteQueryOptions } from '@tanstack/react-query';

import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';

import type { OutletListing, OutletLoaderData, OutletProduct } from './outlet.types';
import { outletProductKey } from './outlet.types';
import { outletQueryParams } from './outlet-query';

export class OutletResourceError extends Error {
  constructor(public readonly status: number) {
    super('Outlet resource unavailable');
    this.name = 'OutletResourceError';
  }
}

export function outletProducts(pages: OutletListing[]) {
  const products = new Map<string, OutletProduct>();
  for (const page of pages)
    for (const product of page.items) {
      const key = outletProductKey(product);
      if (!products.has(key)) products.set(key, product);
    }
  return [...products.values()];
}

export function outletNextCursor(last: OutletListing, previous: readonly unknown[]) {
  return last.cursor && !previous.includes(last.cursor) ? last.cursor : undefined;
}

/** Same-origin resources validate public metadata and authenticated viewer scope. */
export async function requestOutletPage(
  data: OutletLoaderData,
  library: boolean,
  cursor: string | null,
  signal: AbortSignal,
  favorites = false,
): Promise<OutletListing> {
  const params = outletQueryParams(data.filters, cursor);
  const response = await fetch(
    `/resources/outlet/${favorites ? 'favorites' : library ? 'library' : 'items'}?${params}`,
    {
      credentials: 'include',
      cache: 'no-store',
      signal,
      headers: { Accept: 'application/json', [UI_LANGUAGE_HEADER]: data.scope.language },
    },
  );
  if (!response.ok) throw new OutletResourceError(response.status);
  const result: OutletLoaderData = await response.json();
  if (
    result.scope?.viewerId !== data.scope.viewerId ||
    result.scope?.language !== data.scope.language ||
    Boolean(result.scope?.servicesEnabled) !== Boolean(data.scope.servicesEnabled)
  )
    throw new OutletResourceError(409);
  if (!result.listing || !Array.isArray(result.listing.items))
    throw new OutletResourceError(502);
  return result.listing;
}

/** Share the fresh-loader/cursor-chain contract with the infinite list observer. */
export function outletInfiniteOptions(
  data: OutletLoaderData,
  library: boolean,
  initialCursor: string | null,
  favorites = false,
) {
  return infiniteQueryOptions({
    queryKey: [
      'outlet',
      'products-v3',
      favorites ? 'favorites' : library ? 'library' : 'all',
      data.scope,
      data.filters,
      initialCursor,
    ],
    initialPageParam: initialCursor,
    initialData: { pages: [data.listing], pageParams: [initialCursor] },
    queryFn: ({ pageParam, signal }) =>
      pageParam === initialCursor
        ? Promise.resolve(data.listing)
        : requestOutletPage(data, library, pageParam, signal, favorites),
    getNextPageParam: (last, _pages, _param, previous) =>
      outletNextCursor(last, previous),
  });
}
