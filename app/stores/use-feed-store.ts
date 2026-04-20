import { create } from 'zustand';

import type { ChannelPreview, SafePost } from '~/common/types/data.types';
import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

import { debouncedFetchSideBar } from './use-side-bar-store';

export const FEED = 'feed';

type ScrollByTab = Partial<Record<string, number>>;

// * Feed Store
interface FeedStore {
  // 피드 탭 채널 리스트
  feedChannels: ChannelPreview[];
  setFeedChannels: (value: ChannelPreview[], fetch?: boolean) => void;
  addFeedChannel: (value: ChannelPreview, select?: boolean, fetch?: boolean) => void;
  removeFeedChannel: (value: string, fetch?: boolean) => void;

  // 선택된 피드 탭
  feedTab: string;
  setFeedTab: (value: string, fetch?: boolean) => void;
  replayKey: number;
  replay: () => void;

  // 포스트
  posts: SafePost[]; // 초기 로드된 포스트
  setPosts: (value: SafePost[]) => void;
  addPosts: (value: SafePost[]) => void;
  prependPosts: (value: SafePost[]) => void;
  updatePosts: (value: SafePost[]) => void;
  removePost: (postId: string) => void;
  postsCursor: string | null;
  setPostsCursor: (value: string | null) => void;
  newPostsCount: number | null;
  setNewPostsCount: (value: number | null) => void;
  addNewPostsCount: (value: number) => void;

  // 포스트 파일
  filesById: RenderFilesById;
  setFilesById: (value: RenderFilesById) => void;
  addFilesById: (value: RenderFilesById) => void;

  // 포스트 코드블록
  codeHtmlsById: RenderCodeHtmlsById;
  setCodeHtmlsById: (value: RenderCodeHtmlsById) => void;
  addCodeHtmlsById: (value: RenderCodeHtmlsById) => void;
  codeHtmlsByPostId: Record<string, RenderCodeHtmlsById>;
  setCodeHtmlsByPostId: (value: Record<string, RenderCodeHtmlsById>) => void;
  addCodeHtmlsByPostId: (value: Record<string, RenderCodeHtmlsById>) => void;

  // 포스트 페이월
  paywallsByKey: RenderPaywallsByKey;
  setPaywallsByKey: (value: RenderPaywallsByKey) => void;
  addPaywallsByKey: (value: RenderPaywallsByKey) => void;
  paywallsByPostId: Record<string, RenderPaywallsByKey>;
  setPaywallsByPostId: (value: Record<string, RenderPaywallsByKey>) => void;
  addPaywallsByPostId: (value: Record<string, RenderPaywallsByKey>) => void;

  // 포스트 페이월 잠긴 정보
  lockedPaywallsByKey: RenderLockedPaywallsByKey;
  setLockedPaywallsByKey: (value: RenderLockedPaywallsByKey) => void;
  addLockedPaywallsByKey: (value: RenderLockedPaywallsByKey) => void;
  lockedPaywallsByPostId: Record<string, RenderLockedPaywallsByKey>;
  setLockedPaywallsByPostId: (value: Record<string, RenderLockedPaywallsByKey>) => void;
  addLockedPaywallsByPostId: (value: Record<string, RenderLockedPaywallsByKey>) => void;

  // 포스트 상세
  post: SafePost | null;
  setPost: (value: SafePost | null) => void;

  // 풀스크린
  fullscreen: boolean;
  setFullscreen: (value: boolean) => void;

  // 스크롤 관리
  scrollRef: React.RefObject<HTMLDivElement>;
  setScrollRef: (ref: React.RefObject<HTMLDivElement>) => void;
  listScrollByTab: ScrollByTab;
  setListScroll: (tab: string, top: number) => void;
  getListScroll: (tab: string) => number;
  clearListScroll: (tab?: string) => void;
  shouldRestoreListScroll: boolean;
  requestRestoreListScroll: () => void;
  consumeRestoreListScroll: () => void;
  pendingAdjust: {
    prevScrollHeight: number;
    prevScrollTop: number;
    shouldAdjust: boolean;
  } | null;
  setPendingAdjust: (
    value: {
      prevScrollHeight: number;
      prevScrollTop: number;
      shouldAdjust: boolean;
    } | null,
  ) => void;
}

export const useFeedStore = create<FeedStore>((set, get) => ({
  // 피드 탭 채널 리스트
  feedChannels: [],
  setFeedChannels: (value, fetch = false) => {
    set({ feedChannels: value });
    if (fetch) {
      debouncedFetchSideBar({ feedChannels: value.map((channel) => channel.slug) });
    }
  },
  addFeedChannel: (value, select = true, fetch = true) => {
    set((state) => ({
      feedChannels: [...state.feedChannels, value],
    }));
    if (fetch) {
      debouncedFetchSideBar({
        feedChannels: [...get().feedChannels.map((channel) => channel.slug), value.slug],
        ...(select && { selectedFeedChannel: value.slug }),
      });
    }
  },
  removeFeedChannel: (value, fetch = true) => {
    set((state) => ({
      feedChannels: state.feedChannels.filter((channel) => channel.id !== value),
    }));
    if (fetch) {
      const nextChannels = get().feedChannels.filter((channel) => channel.id !== value);
      const selectedFeedChannel = get().feedTab;
      debouncedFetchSideBar({
        feedChannels: nextChannels.map((channel) => channel.slug),
        ...(selectedFeedChannel === value && { selectedFeedChannel: null }),
      });
    }
  },

  // 선택된 피드 탭
  feedTab: FEED,
  setFeedTab: (value, fetch = true) => {
    set({ feedTab: value });
    if (fetch) {
      if (!value || value === FEED) {
        debouncedFetchSideBar({ selectedFeedChannel: null });
      } else {
        debouncedFetchSideBar({ selectedFeedChannel: value });
      }
    }
  },
  replayKey: 0,
  replay: () => set((state) => ({ replayKey: state.replayKey + 1 })),

  // 포스트
  posts: [],
  setPosts: (value) => set({ posts: value }),
  addPosts: (value) => set((state) => ({ posts: [...state.posts, ...value] })),
  prependPosts: (value) => set((state) => ({ posts: [...value, ...state.posts] })),
  updatePosts: (value) =>
    set((state) => {
      const postsMap = new Map<string, SafePost>();
      state.posts.forEach((post) => {
        postsMap.set(post.id, post);
      });
      value.forEach((post) => {
        postsMap.set(post.id, post);
      });
      return { posts: Array.from(postsMap.values()) };
    }),
  removePost: (postId) =>
    set((state) => ({
      posts: state.posts.filter((post) => post.id !== postId),
    })),
  postsCursor: null,
  setPostsCursor: (value) => set({ postsCursor: value }),
  newPostsCount: null,
  setNewPostsCount: (value) => set({ newPostsCount: value }),
  addNewPostsCount: (value) =>
    set((state) => ({
      newPostsCount: (state.newPostsCount || 0) + value,
    })),

  // 포스트 파일
  filesById: {},
  setFilesById: (value) => set({ filesById: value }),
  addFilesById: (value) =>
    set((state) => ({
      filesById: { ...state.filesById, ...value },
    })),

  // 포스트 코드블록
  codeHtmlsById: {},
  setCodeHtmlsById: (value) => set({ codeHtmlsById: value }),
  addCodeHtmlsById: (value) =>
    set((state) => ({
      codeHtmlsById: { ...state.codeHtmlsById, ...value },
    })),
  codeHtmlsByPostId: {},
  setCodeHtmlsByPostId: (value) => set({ codeHtmlsByPostId: value }),
  addCodeHtmlsByPostId: (value) =>
    set((state) => ({
      codeHtmlsByPostId: { ...state.codeHtmlsByPostId, ...value },
    })),

  // 포스트 페이월
  paywallsByKey: {},
  setPaywallsByKey: (value) => set({ paywallsByKey: value }),
  addPaywallsByKey: (value) =>
    set((state) => ({
      paywallsByKey: { ...state.paywallsByKey, ...value },
    })),
  paywallsByPostId: {},
  setPaywallsByPostId: (value) => set({ paywallsByPostId: value }),
  addPaywallsByPostId: (value) =>
    set((state) => ({
      paywallsByPostId: { ...state.paywallsByPostId, ...value },
    })),

  // 포스트 페이월 잠긴 정보
  lockedPaywallsByKey: {},
  setLockedPaywallsByKey: (value) => set({ lockedPaywallsByKey: value }),
  addLockedPaywallsByKey: (value) =>
    set((state) => ({
      lockedPaywallsByKey: { ...state.lockedPaywallsByKey, ...value },
    })),
  lockedPaywallsByPostId: {},
  setLockedPaywallsByPostId: (value) => set({ lockedPaywallsByPostId: value }),
  addLockedPaywallsByPostId: (value) =>
    set((state) => ({
      lockedPaywallsByPostId: { ...state.lockedPaywallsByPostId, ...value },
    })),

  // 포스트 상세
  post: null,
  setPost: (value) => set({ post: value }),

  // 풀스크린
  fullscreen: false,
  setFullscreen: (value) => set({ fullscreen: value }),

  // 스크롤 관리
  scrollRef: { current: null },
  setScrollRef: (ref) => set({ scrollRef: ref }),
  listScrollByTab: {},
  setListScroll: (tab, top) =>
    set((s) => ({
      listScrollByTab: { ...s.listScrollByTab, [tab]: top },
    })),
  getListScroll: (tab) => get().listScrollByTab[tab] ?? 0,
  clearListScroll: (tab) =>
    set((s) => {
      if (!tab) return { listScrollByTab: {} };
      const next = { ...s.listScrollByTab };
      delete next[tab];
      return { listScrollByTab: next };
    }),
  shouldRestoreListScroll: false,
  requestRestoreListScroll: () => set({ shouldRestoreListScroll: true }),
  consumeRestoreListScroll: () => set({ shouldRestoreListScroll: false }),
  pendingAdjust: null,
  setPendingAdjust: (value) => set({ pendingAdjust: value }),
}));
