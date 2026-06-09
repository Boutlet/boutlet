import { useEffect, useRef } from 'react';
import { useRouteLoaderData } from 'react-router';
import { create } from 'zustand';

import type { ChannelData } from '~/common/types/data.types';
import type { loader } from '~/root';

export default function useRootLoaderData() {
  return useRouteLoaderData<typeof loader>('root');
}

export function useRootInitData() {
  const { rootInit } = useRootLoaderData();
  const store = useRootInitDataStore();
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    if (rootInit && rootInit instanceof Promise) {
      rootInit
        .then(([channels]) => {
          if (channels) {
            store.setChannels(channels.items as any);
          }
        })
        .catch((error) => console.error(error));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootInit]);
  return store;
}

// * Root Init Data Store
export interface RootInitDataStore {
  channels: ChannelData[] | null;
  setChannels: (channels: ChannelData[]) => void;
}

export const useRootInitDataStore = create<RootInitDataStore>((set, _get) => ({
  channels: null,
  setChannels: (channels) => set({ channels }),
}));
