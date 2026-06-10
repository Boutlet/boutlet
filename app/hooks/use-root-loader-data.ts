import { useEffect, useRef } from 'react';
import { useRouteLoaderData } from 'react-router';
import { create } from 'zustand';

import type { ChannelData, SafePost } from '~/common/types/data.types';
import type { loader } from '~/root';
import { useFeedStore } from '~/stores/use-feed-store';

export default function useRootLoaderData() {
  return useRouteLoaderData<typeof loader>('root');
}

export function useRootInitData() {
  const { rootInit } = useRootLoaderData();
  const store = useRootInitDataStore();
  const {
    addFilesById,
    addCodeHtmlsByPostId,
    addPaywallsByPostId,
    addLockedPaywallsByPostId,
  } = useFeedStore();
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    if (rootInit && rootInit instanceof Promise) {
      rootInit
        .then(([trendingChannels, trendingPosts, recentChannels]) => {
          if (trendingChannels) {
            store.setTrendingChannels(trendingChannels.items as any);
          }
          if (trendingPosts) {
            store.setTrendingPosts(trendingPosts.items as any);
            addFilesById(trendingPosts.filesById);
            addCodeHtmlsByPostId(trendingPosts.codeHtmlsByPostId);
            addPaywallsByPostId(trendingPosts.paywallsByPostId);
            addLockedPaywallsByPostId(trendingPosts.lockedPaywallsByPostId);
          }
          if (recentChannels) {
            store.setRecentChannels(recentChannels.items as any);
          }
        })
        .catch((error) => console.error(error));
    } else if (rootInit) {
      const [trendingChannels, trendingPosts, recentChannels] = rootInit;
      store.setTrendingChannels(trendingChannels.items as any);
      store.setTrendingPosts(trendingPosts.items as any);
      store.setRecentChannels(recentChannels.items as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootInit]);
  return store;
}

// * Root Init Data Store
export interface RootInitDataStore {
  trendingChannels: ChannelData[] | null;
  setTrendingChannels: (channels: ChannelData[]) => void;

  recentChannels: ChannelData[] | null;
  setRecentChannels: (channels: ChannelData[]) => void;

  trendingPosts: SafePost[] | null;
  setTrendingPosts: (posts: SafePost[]) => void;
}

export const useRootInitDataStore = create<RootInitDataStore>((set, _get) => ({
  trendingChannels: null,
  setTrendingChannels: (channels) => set({ trendingChannels: channels }),

  recentChannels: null,
  setRecentChannels: (channels) => set({ recentChannels: channels }),

  trendingPosts: null,
  setTrendingPosts: (posts) => set({ trendingPosts: posts }),
}));
