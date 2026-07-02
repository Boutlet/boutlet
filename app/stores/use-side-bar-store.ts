import { create } from 'zustand';

import type { JoinedChannelPreview } from '~/common/types/data.types';
import { channelMembersOrder } from '~/lib/api/channels/channel-members.api';
import { debounce } from '~/lib/utils';
import type { PostEditDataResponse } from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-actions/apis/types/post-edit-data.types';

// NOTE: prisma enum은 서버사이드에서만 사용 가능하므로 클라이언트 사이드에서 사용할 enum 별도 정의
export enum SideBarPosition {
  LEFT = 'left',
  RIGHT = 'right',
}

export enum SideBarTab {
  AI = 'ai',
  FEED = 'feed',
  CHANNELS = 'channels',
  ALERT = 'alert',
  PROFILE = 'profile',
}

export const debouncedFetchSideBar = debounce(
  async (payload: {
    position?: SideBarPosition;
    tab?: SideBarTab;
    width?: number;
    feedChannels?: string[];
    selectedFeedChannel?: string | null;
  }) => {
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

export const debouncedChannelMembersOrder = debounce(
  async (channelMemberIds: string[]) => {
    try {
      const response = await channelMembersOrder(channelMemberIds);
      if (response.ok === false) {
        console.error(
          response.data?.error?.message || 'Error updating joined channel member order',
        );
      }
    } catch (error) {
      console.error('Error updating joined channel member order:', error);
    }
  },
  1000,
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

  // 채널 리스트
  joinedChannels: JoinedChannelPreview[] | null;
  setJoinedChannels: (value: JoinedChannelPreview[]) => void;
  reorderJoinedChannels: (activeId: string, overId: string, fetch?: boolean) => void;
  addJoinedChannel: (value: JoinedChannelPreview, prepend?: boolean) => void;
  removeJoinedChannel: (value: JoinedChannelPreview) => void;

  // 로그인 다이얼로그
  loginOpen: boolean;
  setLoginOpen: (value: boolean) => void;

  // 포스트 에디터 다이얼로그
  writePostOpen: boolean;
  setWritePostOpen: (value: boolean) => void;
  editPostOpen: boolean;
  setEditPostOpen: (value: boolean) => void;
  editPostData: PostEditDataResponse | null;
  setEditPostData: (editData: PostEditDataResponse | null) => void;

  // 채널 다이얼로그
  channelOpen: boolean;
  setChannelOpen: (value: boolean) => void;

  // 북마크 시트
  bookmarkOpen: boolean;
  setBookmarkOpen: (value: boolean) => void;

  // 유저 포스트 시트
  userPostsOpen: boolean;
  userPostsHandle: string | null;
  setUserPostsOpen: (value: boolean) => void;
  openUserPostsSheet: (handle: string) => void;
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

  // 채널 리스트
  joinedChannels: null,
  setJoinedChannels: (value) => {
    set({ joinedChannels: value });
  },
  reorderJoinedChannels: (activeId, overId, fetch = false) => {
    if (activeId === overId) return;
    let nextJoinedChannels: JoinedChannelPreview[] | null = null;
    set((state) => {
      const joinedChannels = state.joinedChannels;
      if (!joinedChannels) return state;
      const oldIndex = joinedChannels.findIndex((channel) => channel.id === activeId);
      const newIndex = joinedChannels.findIndex((channel) => channel.id === overId);
      if (oldIndex < 0 || newIndex < 0) return state;
      nextJoinedChannels = [...joinedChannels];
      const [movedChannel] = nextJoinedChannels.splice(oldIndex, 1);
      nextJoinedChannels.splice(newIndex, 0, movedChannel);
      return { joinedChannels: nextJoinedChannels };
    });
    if (!fetch || !nextJoinedChannels) return;
    const channelMemberIds = nextJoinedChannels
      .map((channel) => channel.channelMemberId)
      .filter((id): id is string => Boolean(id));
    if (channelMemberIds.length !== nextJoinedChannels.length) {
      console.warn(
        'Skipped joined channel order persistence because some channelMemberIds are missing.',
      );
      return;
    }
    debouncedChannelMembersOrder(channelMemberIds);
  },
  addJoinedChannel: (value, prepend = false) => {
    const alreadyExists = get().joinedChannels?.some(
      (channel) => channel.id === value.id,
    );
    if (alreadyExists) return;
    set((state) => ({
      joinedChannels: prepend
        ? [value, ...(state.joinedChannels || [])]
        : [...(state.joinedChannels || []), value],
    }));
  },
  removeJoinedChannel: (value) => {
    set((state) => ({
      joinedChannels:
        state.joinedChannels?.filter((channel) => channel.id !== value.id) || null,
    }));
  },

  // 로그인 다이얼로그
  loginOpen: false,
  setLoginOpen: (value) => set({ loginOpen: value }),

  // 포스트 에디터 다이얼로그
  writePostOpen: false,
  setWritePostOpen: (value) => set({ writePostOpen: value }),
  editPostOpen: false,
  setEditPostOpen: (value) => set({ editPostOpen: value }),
  editPostData: null,
  setEditPostData: (editData) => set({ editPostData: editData }),

  // 채널 다이얼로그
  channelOpen: false,
  setChannelOpen: (value) => set({ channelOpen: value }),

  // 북마크 시트
  bookmarkOpen: false,
  setBookmarkOpen: (value) => set({ bookmarkOpen: value }),

  // 유저 포스트 시트
  userPostsOpen: false,
  userPostsHandle: null,
  setUserPostsOpen: (value) => set({ userPostsOpen: value }),
  openUserPostsSheet: (handle) => set({ userPostsHandle: handle, userPostsOpen: true }),
}));
