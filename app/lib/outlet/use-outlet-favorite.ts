import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLayoutEffect } from 'react';

import { getListSession } from '~/lib/lists/list-session';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { OutletProduct } from './outlet.types';
import {
  outletFavoriteKey,
  type OutletFavoriteState,
  saveOutletFavorite,
} from './outlet-favorite';
import { OutletResourceError } from './outlet-list';

export function useOutletFavorite(product: OutletProduct, viewerId?: string | null) {
  const client = useQueryClient();
  const generation = getListSession(client).generation;
  const key = outletFavoriteKey(viewerId ?? null, product.id, generation, product.kind);
  const initial = Boolean(viewerId && product.isFavorite);
  const { data: state } = useQuery<OutletFavoriteState>({
    queryKey: key,
    enabled: false,
    initialData: { isFavorite: initial, pending: false, error: false },
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
  });
  useLayoutEffect(() => {
    const key = outletFavoriteKey(viewerId ?? null, product.id, generation, product.kind);
    const current = client.getQueryData<OutletFavoriteState>(key);
    if (!current?.pending)
      client.setQueryData(key, {
        isFavorite: Boolean(viewerId && product.isFavorite),
        pending: false,
        error: false,
      });
  }, [client, product, viewerId, generation]);
  const toggle = async () => {
    if (!viewerId) {
      openLoginDialog();
      return;
    }
    try {
      await saveOutletFavorite(client, viewerId, product.id, initial, product.kind);
    } catch (error) {
      if (error instanceof OutletResourceError && error.status === 401) openLoginDialog();
    }
  };
  return { ...state!, toggle };
}
