import { create } from 'zustand';

import type { SafePostWithDocument } from '~/common/types/safe-data.types';

export enum FeedTab {
  POSTS = 'posts',
  // INSIGHTS = 'insights',
  // NEWS = 'news',
}

type ScrollByTab = Partial<Record<FeedTab, number>>;

// * Feed Store
interface FeedStore {
  feedTab: FeedTab;
  setFeedTab: (value: FeedTab) => void;

  // 포스트
  posts: SafePostWithDocument[]; // 초기 로드된 포스트
  setPosts: (value: SafePostWithDocument[]) => void;
  addPosts: (value: SafePostWithDocument[]) => void;
  prependPosts: (value: SafePostWithDocument[]) => void;
  updatePosts: (value: SafePostWithDocument[]) => void;
  postsCursor: string | null;
  setPostsCursor: (value: string | null) => void;
  newPostsCount: number | null;
  setNewPostsCount: (value: number | null) => void;
  addNewPostsCount: (value: number) => void;

  // 풀스크린
  fullscreen: boolean;
  setFullscreen: (value: boolean) => void;

  // 스크롤
  scrollRef: React.RefObject<HTMLDivElement>;
  setScrollRef: (ref: React.RefObject<HTMLDivElement>) => void;
  listScrollByTab: ScrollByTab;
  setListScroll: (tab: FeedTab, top: number) => void;
  getListScroll: (tab: FeedTab) => number;
  clearListScroll: (tab?: FeedTab) => void;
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
  feedTab: FeedTab.POSTS,
  setFeedTab: (value) => set({ feedTab: value }),

  // 포스트
  posts: [],
  setPosts: (value) => set({ posts: value }),
  addPosts: (value) => set((state) => ({ posts: [...state.posts, ...value] })),
  prependPosts: (value) => set((state) => ({ posts: [...value, ...state.posts] })),
  updatePosts: (value) =>
    set((state) => {
      const postsMap = new Map<string, SafePostWithDocument>();
      state.posts.forEach((post) => {
        postsMap.set(post.id, post);
      });
      value.forEach((post) => {
        postsMap.set(post.id, post);
      });
      return { posts: Array.from(postsMap.values()) };
    }),
  postsCursor: null,
  setPostsCursor: (value) => set({ postsCursor: value }),
  newPostsCount: null,
  setNewPostsCount: (value) => set({ newPostsCount: value }),
  addNewPostsCount: (value) =>
    set((state) => ({
      newPostsCount: (state.newPostsCount || 0) + value,
    })),

  // 풀스크린
  fullscreen: false,
  setFullscreen: (value) => set({ fullscreen: value }),

  // 스크롤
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
  pendingAdjust: null,
  setPendingAdjust: (value) => set({ pendingAdjust: value }),
}));
