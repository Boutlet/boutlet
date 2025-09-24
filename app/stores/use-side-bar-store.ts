import { create } from 'zustand';

import type { ClientSocial } from '~/common/types';
import { bts, debounce } from '~/lib/utils';

// NOTE: prisma enum은 서버사이드에서만 사용 가능하므로 클라이언트 사이드에서 사용할 enum 별도 정의
export enum SideBarPosition {
  LEFT = 'left',
  RIGHT = 'right',
}

export enum SideBarTab {
  AI = 'ai',
  FEED = 'feed',
  ALERT = 'alert',
  PROFILE = 'profile',
}

export enum FeedTab {
  NEWS = 'news',
}

export const debouncedFetchSideBar = debounce(
  async (payload: { position?: SideBarPosition; tab?: SideBarTab; width?: number }) => {
    try {
      return await fetch('/api/side-bar', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (error) {
      console.error('Error updating sidebar position:', error);
    }
  },
  300,
);

// * SideBar Store
interface SideBarStore {
  tab: SideBarTab | null;
  width: number | null;
  position: SideBarPosition | null;
  toggleTabChange: (value: SideBarTab | null, fetch?: boolean) => void;
  handleTabChange: (value: SideBarTab | null, fetch?: boolean) => void;
  handleWidthChange: (value: number, fetch?: boolean) => void;
  handlePositionChange: (value: SideBarPosition, fetch?: boolean) => void;
  closeTab: (fetch?: boolean) => void;

  // Feed
  feedTab: FeedTab;
  handleFeedTabChange: (value: FeedTab) => void;
  social: ClientSocial | null;
  prevSocialId: string | null;
  handleSocialChange: (value: ClientSocial | null) => void;
  fullscreen: boolean;
  handleFullscreenChange: (value: boolean) => void;
}

export const useSideBarStore = create<SideBarStore>((set, get) => ({
  tab: null,
  width: null,
  position: null,
  toggleTabChange: (value, fetch = true) => {
    const newTab = get().tab === value ? null : value; // 토글
    set({ tab: newTab });
    if (fetch) debouncedFetchSideBar({ tab: newTab });
  },
  handleTabChange: (value, fetch = true) => {
    set({ tab: value });
    if (fetch) debouncedFetchSideBar({ tab: value });
  },
  handleWidthChange: (value, fetch = true) => {
    set({ width: value });
    if (fetch) debouncedFetchSideBar({ width: value });
  },
  handlePositionChange: (value, fetch = true) => {
    set({ position: value });
    if (fetch) debouncedFetchSideBar({ position: value });
  },
  closeTab: (fetch = true) => {
    set({ tab: null });
    if (fetch) debouncedFetchSideBar({ tab: null });
  },

  // Feed
  feedTab: FeedTab.NEWS,
  handleFeedTabChange: (value) => set({ feedTab: value }),
  social: null,
  prevSocialId: null,
  handleSocialChange: (value) =>
    set((prev) => {
      return {
        social: value,
        prevSocialId: prev.social?._id ? bts(prev.social?._id) : null,
      };
    }),
  fullscreen: false,
  handleFullscreenChange: (value) => set({ fullscreen: value }),
}));
