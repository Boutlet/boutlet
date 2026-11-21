import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';

import { type OutletKind, type OutletListing, outletProductKey } from './outlet.types';
import { OutletResourceError } from './outlet-list';

export type OutletFavoriteState = {
  isFavorite: boolean;
  pending: boolean;
  error: boolean;
};
export const outletFavoriteKey = (
  viewerId: string | null,
  id: string,
  generation: number,
  kind: OutletKind = 'section',
) => ['outlet-favorite', generation, viewerId, outletProductKey({ id, kind })] as const;

export async function requestOutletFavorite(
  id: string,
  isFavorite: boolean,
  viewerId: string,
  kind: OutletKind = 'section',
) {
  const idField = kind === 'service' ? 'serviceId' : 'paywallId';
  const response = await fetch('/resources/outlet/favorites', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ [idField]: id, isFavorite }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new OutletResourceError(response.status);
  const result = await response.json();
  if (
    result?.viewerId !== viewerId ||
    result?.[idField] !== id ||
    result?.isFavorite !== isFavorite
  )
    throw new OutletResourceError(409);
  return isFavorite;
}

/** Only the authenticated viewer's product lists are patched. Other viewers stay isolated. */
export function applyOutletFavorite(
  client: QueryClient,
  viewerId: string,
  id: string,
  isFavorite: boolean,
  kind: OutletKind = 'section',
) {
  const key = outletProductKey({ id, kind });
  const queries = client.getQueryCache().findAll({ queryKey: ['outlet', 'products-v3'] });
  for (const query of queries) {
    const scope = query.queryKey[3] as { viewerId?: string } | undefined;
    if (scope?.viewerId !== viewerId) continue;
    const favorites = query.queryKey[2] === 'favorites';
    client.setQueryData<InfiniteData<OutletListing, string | null>>(
      query.queryKey,
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items
              .filter(
                (item) => !(favorites && !isFavorite && outletProductKey(item) === key),
              )
              .map((item) =>
                outletProductKey(item) === key ? { ...item, isFavorite } : item,
              ),
          })),
        },
    );
  }
}

/** Show the favorite state immediately, while serializing writes across duplicate cards. */
export async function saveOutletFavorite(
  client: QueryClient,
  viewerId: string,
  id: string,
  initial: boolean,
  kind: OutletKind = 'section',
) {
  const generation = getListSession(client).generation;
  const key = outletFavoriteKey(viewerId, id, generation, kind);
  const previous = client.getQueryData<OutletFavoriteState>(key) ?? {
    isFavorite: initial,
    pending: false,
    error: false,
  };
  if (previous.pending) return;
  const isCurrent = () =>
    isListGenerationCurrent(client, generation) &&
    (!getListSession(client).session ||
      getListSession(client).session?.viewerId === viewerId);
  const desired = !previous.isFavorite;
  client.setQueryData(key, { isFavorite: desired, pending: true, error: false });
  try {
    const isFavorite = await requestOutletFavorite(id, desired, viewerId, kind);
    if (!isCurrent()) return;
    // Keep the card available for rollback/retry until removal is confirmed.
    // Every mounted copy already shows the optimistic state through the shared key.
    applyOutletFavorite(client, viewerId, id, isFavorite, kind);
    client.setQueryData(key, { isFavorite, pending: false, error: false });
  } catch (error) {
    if (!isCurrent()) return;
    client.setQueryData(key, { ...previous, pending: false, error: true });
    throw error;
  }
}
