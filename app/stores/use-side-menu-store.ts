import { create } from 'zustand';

import type { JoinedChannelPreview, SafePost } from '~/common/types/data.types';
import { channelMembersOrder } from '~/lib/api/channels/channel-members.api';
import { debounce } from '~/lib/utils';
import type { PostEditDataResponse } from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-actions/apis/types/post-edit-data.types';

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

// * SideMenu Store
interface SideMenuStore {
  // 채널 리스트
  joinedChannels: JoinedChannelPreview[] | null;
  setJoinedChannels: (value: JoinedChannelPreview[]) => void;
  reorderJoinedChannels: (activeId: string, overId: string, fetch?: boolean) => void;
  addJoinedChannel: (value: JoinedChannelPreview, prepend?: boolean) => void;
  removeJoinedChannel: (value: JoinedChannelPreview) => void;

  // 코멘트 다이얼로그
  commentDialogOpen: boolean;
  setCommentDialogOpen: (value: boolean) => void;
  selectedPost: SafePost | null;
  setSelectedPost: (value: SafePost | null) => void;
  handleCommentOpen: (post: SafePost) => void;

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
}

export const useSideMenuStore = create<SideMenuStore>((set, get) => ({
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

  // 코멘트 다이얼로그
  commentDialogOpen: false,
  setCommentDialogOpen: (value) => set({ commentDialogOpen: value }),
  selectedPost: null,
  setSelectedPost: (value) => set({ selectedPost: value }),
  handleCommentOpen: (post) => {
    set({ selectedPost: post, commentDialogOpen: true });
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
}));
