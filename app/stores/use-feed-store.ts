import { create } from 'zustand';

import { CRYPTO_NEWS_SLUG } from '~/common/channel';
import { FEED_MAIN_BANNED_CHANNEL_SLUGS } from '~/common/config';
import type {
  ChannelMemberPreview,
  ChannelPreview,
  PostReactionOnlyKind,
  SafePost,
} from '~/common/types/data.types';
import type {
  StreamPostSnapshot,
  StreamReactionSummary,
} from '~/common/types/stream-payload.types';
import type { FeedPendingAdjust } from '~/lib/feed-scroll';
import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

import { useCryptoNewsStore } from './use-crypto-news-store';
import { debouncedFetchSideBar } from './use-side-bar-store';

export const FEED = 'feed';

export const userFeedKey = (handle: string) => `@${handle}`;

export const userPostsSheetFeedKey = (handle: string, keyword = '') =>
  keyword ? `${userFeedKey(handle)}::${keyword}` : userFeedKey(handle);

export const channelPostsFeedKey = (slug: string, keyword = '') =>
  keyword ? `${slug}::${keyword}` : slug;

type ScrollByTab = Partial<Record<string, number>>;

// 채널별 피드 상태
export interface ChannelFeedState {
  posts: SafePost[] | null;
  cursor: string | null;
  newPostsCount: number | null;
  loaded: boolean;
  pinnedPosts: SafePost[] | null;
  pinnedLoaded: boolean;
  member?: ChannelMemberPreview | null;
}

export interface BookmarkFeedState {
  posts: SafePost[] | null;
  cursor: string | null;
  loaded: boolean;
  stale: boolean;
}

export interface UserFeedState {
  posts: SafePost[] | null;
  cursor: string | null;
  loaded: boolean;
}

const createEmptyChannelFeed = (): ChannelFeedState => ({
  posts: null,
  cursor: null,
  newPostsCount: null,
  loaded: false,
  pinnedPosts: null,
  pinnedLoaded: false,
});

const createEmptyBookmarkFeed = (): BookmarkFeedState => ({
  posts: null,
  cursor: null,
  loaded: false,
  stale: false,
});

const createEmptyUserFeed = (): UserFeedState => ({
  posts: null,
  cursor: null,
  loaded: false,
});

const FEED_MAIN_BANNED_CHANNEL_SLUG_SET = new Set(FEED_MAIN_BANNED_CHANNEL_SLUGS);

const isBannedMainFeedPost = (post: SafePost): boolean =>
  post.channel?.slug != null && FEED_MAIN_BANNED_CHANNEL_SLUG_SET.has(post.channel.slug);

const filterMainFeedPosts = (posts: SafePost[]): SafePost[] =>
  posts.filter((post) => !isBannedMainFeedPost(post));

const mergePostsByMap = (
  base: SafePost[],
  incoming: SafePost[],
  prepend = false,
): SafePost[] => {
  const map = new Map<string, SafePost>();
  if (prepend) {
    incoming.forEach((post) => map.set(post.id, post));
    base.forEach((post) => {
      if (!map.has(post.id)) map.set(post.id, post);
    });
  } else {
    base.forEach((post) => map.set(post.id, post));
    incoming.forEach((post) => map.set(post.id, post));
  }
  return Array.from(map.values());
};

const streamSnapshotToPostPatch = (snapshot: StreamPostSnapshot): Partial<SafePost> => ({
  title: snapshot.title,
  previewText: snapshot.previewText,
  status: snapshot.status as SafePost['status'],
  visibility: snapshot.visibility as SafePost['visibility'],
  publishedAt: snapshot.publishedAt,
  updatedAt: snapshot.updatedAt,
  commentCount: snapshot.commentCount,
  reactionCount: snapshot.reactionCount,
  likeCount: snapshot.likeCount,
});

const mergePostWithPatch = (post: SafePost, patch: Partial<SafePost>): SafePost => ({
  ...post,
  ...patch,
});

const toReactionEntries = (summary: StreamReactionSummary): PostReactionOnlyKind[] =>
  Object.entries(summary.byKind).flatMap(([kind, count]) => {
    const safeCount = Math.max(0, Number(count) || 0);
    return Array.from({ length: safeCount }, (_, index) => ({
      userId: `stream:${kind}:${index}`,
      kind: kind as PostReactionOnlyKind['kind'],
    }));
  });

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

  // 포스트 (기본 피드)
  posts: SafePost[] | null;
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

  // 채널별 피드
  channelFeeds: Record<string, ChannelFeedState>;
  setChannelFeed: (slug: string, value: Partial<ChannelFeedState>) => void;
  addChannelPosts: (slug: string, value: SafePost[]) => void;
  prependChannelPosts: (slug: string, value: SafePost[]) => void;
  upsertChannelFeedPost: (post: SafePost, prepend?: boolean) => void;
  setChannelCursor: (slug: string, cursor: string | null) => void;
  setChannelNewPostsCount: (slug: string, value: number | null) => void;
  addChannelNewPostsCount: (slug: string, value: number) => void;
  clearChannelFeed: (slug: string) => void;

  // 사용자별 피드
  userFeeds: Record<string, UserFeedState>;
  setUserFeed: (key: string, value: Partial<UserFeedState>) => void;
  addUserPosts: (key: string, value: SafePost[]) => void;
  setUserCursor: (key: string, cursor: string | null) => void;
  clearUserFeed: (key: string) => void;

  // 북마크 검색 캐시
  bookmarkKeyword: string;
  setBookmarkKeyword: (value: string) => void;
  bookmarkFeedsByKeyword: Record<string, BookmarkFeedState>;
  setBookmarkFeed: (keyword: string, value: Partial<BookmarkFeedState>) => void;
  replaceBookmarkPosts: (keyword: string, value: SafePost[]) => void;
  addBookmarkPosts: (keyword: string, value: SafePost[]) => void;
  prependBookmarkFeedPost: (post: SafePost) => void;
  setBookmarkCursor: (keyword: string, cursor: string | null) => void;
  removePostFromBookmarkFeeds: (postId: string) => void;
  invalidateBookmarkFeed: (keyword?: string) => void;
  invalidateFilteredBookmarkFeeds: () => void;

  // 크로스컷 헬퍼 (기본 + 모든 채널 캐시 일괄 반영)
  updatePostsEverywhere: (value: SafePost[]) => void;
  removePostEverywhere: (postId: string) => void;
  prependPostEverywhere: (post: SafePost) => void;
  findPostById: (postId: string) => SafePost | undefined;
  applyPostPatch: (postId: string, snapshot: StreamPostSnapshot) => void;
  incrementPostCommentCount: (postId: string, delta: number) => void;
  applyReactionSummaryToPost: (postId: string, summary: StreamReactionSummary) => void;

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
  pendingAdjust: FeedPendingAdjust | null;
  setPendingAdjust: (value: FeedPendingAdjust | null) => void;

  // 메인 Outlet 피드 리스트 컨텍스트 (Home / ChannelPosts)
  mainListFeedKey: string | null;
  setMainListFeedKey: (value: string | null) => void;

  hydrationKey: number;
  reset: (options?: { preserveScrollRef?: boolean }) => void;
}

type FeedStoreData = Pick<
  FeedStore,
  | 'feedChannels'
  | 'feedTab'
  | 'replayKey'
  | 'posts'
  | 'postsCursor'
  | 'newPostsCount'
  | 'channelFeeds'
  | 'userFeeds'
  | 'bookmarkKeyword'
  | 'bookmarkFeedsByKeyword'
  | 'filesById'
  | 'codeHtmlsById'
  | 'codeHtmlsByPostId'
  | 'paywallsByKey'
  | 'paywallsByPostId'
  | 'lockedPaywallsByKey'
  | 'lockedPaywallsByPostId'
  | 'post'
  | 'fullscreen'
  | 'scrollRef'
  | 'listScrollByTab'
  | 'shouldRestoreListScroll'
  | 'pendingAdjust'
  | 'mainListFeedKey'
  | 'hydrationKey'
>;

const createInitialFeedStoreData = (): FeedStoreData => ({
  feedChannels: [],
  feedTab: FEED,
  replayKey: 0,
  posts: null,
  postsCursor: null,
  newPostsCount: null,
  channelFeeds: {},
  userFeeds: {},
  bookmarkKeyword: '',
  bookmarkFeedsByKeyword: {},
  filesById: {},
  codeHtmlsById: {},
  codeHtmlsByPostId: {},
  paywallsByKey: {},
  paywallsByPostId: {},
  lockedPaywallsByKey: {},
  lockedPaywallsByPostId: {},
  post: null,
  fullscreen: false,
  scrollRef: { current: null },
  listScrollByTab: {},
  shouldRestoreListScroll: false,
  pendingAdjust: null,
  mainListFeedKey: null,
  hydrationKey: 0,
});

export const useFeedStore = create<FeedStore>((set, get) => ({
  ...createInitialFeedStoreData(),
  reset: (options) => {
    const preserveScrollRef = options?.preserveScrollRef ?? true;
    set({
      ...createInitialFeedStoreData(),
      hydrationKey: get().hydrationKey + 1,
      ...(preserveScrollRef && { scrollRef: get().scrollRef }),
    });
  },

  // 피드 탭 채널 리스트
  setFeedChannels: (value, fetch = false) => {
    const uniqueFeedChannels = value.filter(
      (channel, index, self) => index === self.findIndex((t) => t.id === channel.id),
    );
    set({ feedChannels: uniqueFeedChannels });
    if (fetch) {
      debouncedFetchSideBar({
        feedChannels: uniqueFeedChannels.map((channel) => channel.slug),
      });
    }
  },
  addFeedChannel: (value, select = true, fetch = true) => {
    const alreadyExists = get().feedChannels.some((channel) => channel.id === value.id);
    if (alreadyExists) return;
    set((state) => ({
      feedChannels: [...state.feedChannels, value],
      ...(select && { feedTab: value.slug }),
    }));
    if (fetch) {
      debouncedFetchSideBar({
        feedChannels: [...get().feedChannels.map((channel) => channel.slug), value.slug],
        ...(select && { selectedFeedChannel: value.slug }),
      });
    }
  },
  removeFeedChannel: (value, fetch = true) => {
    const removedSlug = get().feedChannels.find((channel) => channel.id === value)?.slug;
    set((state) => {
      const next = { ...state.channelFeeds };
      if (removedSlug) delete next[removedSlug];
      return {
        feedChannels: state.feedChannels.filter((channel) => channel.id !== value),
        channelFeeds: next,
      };
    });
    if (removedSlug === CRYPTO_NEWS_SLUG) {
      useCryptoNewsStore.getState().setNewsList([]);
      useCryptoNewsStore.getState().setNewsListCursor(null);
    }
    if (fetch) {
      const nextChannels = get().feedChannels.filter((channel) => channel.id !== value);
      const selectedFeedChannel = get().feedTab;
      debouncedFetchSideBar({
        feedChannels: nextChannels.map((channel) => channel.slug),
        ...(selectedFeedChannel === removedSlug && { selectedFeedChannel: null }),
      });
    }
  },

  // 선택된 피드 탭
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
  replay: () => set((state) => ({ replayKey: state.replayKey + 1 })),

  // 포스트 (기본 피드)
  setPosts: (value) => set({ posts: filterMainFeedPosts(value) }),
  addPosts: (value) =>
    set((state) => ({
      posts: filterMainFeedPosts(
        mergePostsByMap(state.posts ?? [], filterMainFeedPosts(value)),
      ),
    })),
  prependPosts: (value) =>
    set((state) => ({
      posts: filterMainFeedPosts(
        mergePostsByMap(state.posts ?? [], filterMainFeedPosts(value), true),
      ),
    })),
  updatePosts: (value) =>
    set((state) => {
      const basePosts = state.posts ?? [];
      const ids = new Set(basePosts.map((post) => post.id));
      const updates = filterMainFeedPosts(value).filter((post) => ids.has(post.id));
      const merged = updates.length > 0 ? mergePostsByMap(basePosts, updates) : basePosts;
      const nextPosts = filterMainFeedPosts(merged);
      if (nextPosts.length === basePosts.length && updates.length === 0) return {};
      return { posts: nextPosts };
    }),
  removePost: (postId) =>
    set((state) => ({
      posts: state.posts.filter((post) => post.id !== postId),
    })),
  setPostsCursor: (value) => set({ postsCursor: value }),
  setNewPostsCount: (value) => set({ newPostsCount: value }),
  addNewPostsCount: (value) =>
    set((state) => ({
      newPostsCount: (state.newPostsCount || 0) + value,
    })),

  // 채널별 피드
  setChannelFeed: (slug, value) =>
    set((state) => {
      const prev = state.channelFeeds[slug] ?? createEmptyChannelFeed();
      return {
        channelFeeds: {
          ...state.channelFeeds,
          [slug]: { ...prev, ...value },
        },
      };
    }),
  addChannelPosts: (slug, value) =>
    set((state) => {
      const prev = state.channelFeeds[slug] ?? createEmptyChannelFeed();
      return {
        channelFeeds: {
          ...state.channelFeeds,
          [slug]: { ...prev, posts: mergePostsByMap(prev.posts ?? [], value) },
        },
      };
    }),
  prependChannelPosts: (slug, value) =>
    set((state) => {
      const prev = state.channelFeeds[slug] ?? createEmptyChannelFeed();
      return {
        channelFeeds: {
          ...state.channelFeeds,
          [slug]: { ...prev, posts: mergePostsByMap(prev.posts ?? [], value, true) },
        },
      };
    }),
  upsertChannelFeedPost: (post, prepend = false) =>
    set((state) => {
      const slug = post.channel?.slug;
      if (!slug) return {};

      const prev = state.channelFeeds[slug] ?? createEmptyChannelFeed();
      return {
        channelFeeds: {
          ...state.channelFeeds,
          [slug]: {
            ...prev,
            posts: mergePostsByMap(prev.posts ?? [], [post], prepend),
          },
        },
      };
    }),
  setChannelCursor: (slug, cursor) =>
    set((state) => {
      const prev = state.channelFeeds[slug] ?? createEmptyChannelFeed();
      return {
        channelFeeds: {
          ...state.channelFeeds,
          [slug]: { ...prev, cursor },
        },
      };
    }),
  setChannelNewPostsCount: (slug, value) =>
    set((state) => {
      const prev = state.channelFeeds[slug] ?? createEmptyChannelFeed();
      return {
        channelFeeds: {
          ...state.channelFeeds,
          [slug]: { ...prev, newPostsCount: value },
        },
      };
    }),
  addChannelNewPostsCount: (slug, value) =>
    set((state) => {
      const prev = state.channelFeeds[slug] ?? createEmptyChannelFeed();
      return {
        channelFeeds: {
          ...state.channelFeeds,
          [slug]: {
            ...prev,
            newPostsCount: (prev.newPostsCount || 0) + value,
          },
        },
      };
    }),
  clearChannelFeed: (slug) =>
    set((state) => {
      if (!(slug in state.channelFeeds)) return {};
      const next = { ...state.channelFeeds };
      delete next[slug];
      return { channelFeeds: next };
    }),

  // 사용자별 피드
  setUserFeed: (key, value) =>
    set((state) => {
      const prev = state.userFeeds[key] ?? createEmptyUserFeed();
      return {
        userFeeds: {
          ...state.userFeeds,
          [key]: { ...prev, ...value },
        },
      };
    }),
  addUserPosts: (key, value) =>
    set((state) => {
      const prev = state.userFeeds[key] ?? createEmptyUserFeed();
      return {
        userFeeds: {
          ...state.userFeeds,
          [key]: { ...prev, posts: mergePostsByMap(prev.posts ?? [], value) },
        },
      };
    }),
  setUserCursor: (key, cursor) =>
    set((state) => {
      const prev = state.userFeeds[key] ?? createEmptyUserFeed();
      return {
        userFeeds: {
          ...state.userFeeds,
          [key]: { ...prev, cursor },
        },
      };
    }),
  clearUserFeed: (key) =>
    set((state) => {
      if (!(key in state.userFeeds)) return {};
      const next = { ...state.userFeeds };
      delete next[key];
      return { userFeeds: next };
    }),

  // 북마크 검색 캐시
  setBookmarkKeyword: (value) => set({ bookmarkKeyword: value }),
  setBookmarkFeed: (keyword, value) =>
    set((state) => {
      const prev = state.bookmarkFeedsByKeyword[keyword] ?? createEmptyBookmarkFeed();
      return {
        bookmarkFeedsByKeyword: {
          ...state.bookmarkFeedsByKeyword,
          [keyword]: { ...prev, ...value },
        },
      };
    }),
  replaceBookmarkPosts: (keyword, value) =>
    set((state) => {
      const prev = state.bookmarkFeedsByKeyword[keyword] ?? createEmptyBookmarkFeed();
      return {
        bookmarkFeedsByKeyword: {
          ...state.bookmarkFeedsByKeyword,
          [keyword]: {
            ...prev,
            posts: value,
            loaded: true,
            stale: false,
          },
        },
      };
    }),
  addBookmarkPosts: (keyword, value) =>
    set((state) => {
      const prev = state.bookmarkFeedsByKeyword[keyword] ?? createEmptyBookmarkFeed();
      return {
        bookmarkFeedsByKeyword: {
          ...state.bookmarkFeedsByKeyword,
          [keyword]: {
            ...prev,
            posts: mergePostsByMap(prev.posts ?? [], value),
            loaded: true,
            stale: false,
          },
        },
      };
    }),
  prependBookmarkFeedPost: (post) =>
    set((state) => {
      const keyword = '';
      const prev = state.bookmarkFeedsByKeyword[keyword];
      if (!prev?.loaded) return {};
      return {
        bookmarkFeedsByKeyword: {
          ...state.bookmarkFeedsByKeyword,
          [keyword]: {
            ...prev,
            posts: mergePostsByMap(prev.posts ?? [], [post], true),
            stale: false,
          },
        },
      };
    }),
  setBookmarkCursor: (keyword, cursor) =>
    set((state) => {
      const prev = state.bookmarkFeedsByKeyword[keyword] ?? createEmptyBookmarkFeed();
      return {
        bookmarkFeedsByKeyword: {
          ...state.bookmarkFeedsByKeyword,
          [keyword]: { ...prev, cursor },
        },
      };
    }),
  removePostFromBookmarkFeeds: (postId) =>
    set((state) => {
      let changed = false;
      const nextBookmarkFeeds: Record<string, BookmarkFeedState> = {};
      for (const [keyword, feed] of Object.entries(state.bookmarkFeedsByKeyword)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((post) => post.id === postId)) {
          nextBookmarkFeeds[keyword] = feed;
          continue;
        }
        changed = true;
        nextBookmarkFeeds[keyword] = {
          ...feed,
          posts: feedPosts.filter((post) => post.id !== postId),
        };
      }
      if (!changed) return {};
      return { bookmarkFeedsByKeyword: nextBookmarkFeeds };
    }),
  invalidateBookmarkFeed: (keyword) =>
    set((state) => {
      if (keyword !== undefined) {
        const prev = state.bookmarkFeedsByKeyword[keyword];
        if (!prev || prev.stale) return {};
        return {
          bookmarkFeedsByKeyword: {
            ...state.bookmarkFeedsByKeyword,
            [keyword]: {
              ...prev,
              stale: true,
            },
          },
        };
      }

      let changed = false;
      const nextBookmarkFeeds: Record<string, BookmarkFeedState> = {};
      for (const [feedKeyword, feed] of Object.entries(state.bookmarkFeedsByKeyword)) {
        if (feed.stale) {
          nextBookmarkFeeds[feedKeyword] = feed;
          continue;
        }
        changed = true;
        nextBookmarkFeeds[feedKeyword] = {
          ...feed,
          stale: true,
        };
      }
      if (!changed) return {};
      return { bookmarkFeedsByKeyword: nextBookmarkFeeds };
    }),
  invalidateFilteredBookmarkFeeds: () =>
    set((state) => {
      let changed = false;
      const nextBookmarkFeeds: Record<string, BookmarkFeedState> = {};
      for (const [keyword, feed] of Object.entries(state.bookmarkFeedsByKeyword)) {
        if (keyword === '' || feed.stale) {
          nextBookmarkFeeds[keyword] = feed;
          continue;
        }
        changed = true;
        nextBookmarkFeeds[keyword] = {
          ...feed,
          stale: true,
        };
      }
      if (!changed) return {};
      return { bookmarkFeedsByKeyword: nextBookmarkFeeds };
    }),

  // 크로스컷 헬퍼
  updatePostsEverywhere: (value) =>
    set((state) => {
      // 기본 피드에 존재하는 항목만 갱신
      const basePosts = state.posts ?? [];
      const baseIds = new Set(basePosts.map((post) => post.id));
      const baseUpdates = value.filter((post) => baseIds.has(post.id));
      const merged =
        baseUpdates.length > 0 ? mergePostsByMap(basePosts, baseUpdates) : basePosts;
      const filtered = filterMainFeedPosts(merged);
      const nextPosts =
        filtered.length !== merged.length || baseUpdates.length > 0
          ? filtered
          : state.posts;

      // 각 채널 피드(일반 + 고정)에 존재하는 항목만 갱신
      let channelsChanged = false;
      const nextChannelFeeds: Record<string, ChannelFeedState> = {};
      for (const [slug, feed] of Object.entries(state.channelFeeds)) {
        const feedPosts = feed.posts ?? [];
        const pinnedPosts = feed.pinnedPosts ?? [];
        const ids = new Set([
          ...feedPosts.map((post) => post.id),
          ...pinnedPosts.map((post) => post.id),
        ]);
        const updates = value.filter((post) => ids.has(post.id));
        if (updates.length === 0) {
          nextChannelFeeds[slug] = feed;
          continue;
        }
        channelsChanged = true;
        const nextFeed: ChannelFeedState = { ...feed };
        const feedPostUpdates = updates.filter((post) =>
          feedPosts.some((item) => item.id === post.id),
        );
        if (feedPostUpdates.length > 0) {
          nextFeed.posts = mergePostsByMap(feedPosts, feedPostUpdates);
        }
        const pinnedUpdates = updates.filter((post) =>
          pinnedPosts.some((item) => item.id === post.id),
        );
        if (pinnedUpdates.length > 0) {
          nextFeed.pinnedPosts = mergePostsByMap(pinnedPosts, pinnedUpdates);
        }
        nextChannelFeeds[slug] = nextFeed;
      }

      let bookmarksChanged = false;
      const nextBookmarkFeeds: Record<string, BookmarkFeedState> = {};
      for (const [keyword, feed] of Object.entries(state.bookmarkFeedsByKeyword)) {
        const feedPosts = feed.posts ?? [];
        const ids = new Set(feedPosts.map((post) => post.id));
        const updates = value.filter((post) => ids.has(post.id));
        if (updates.length === 0) {
          nextBookmarkFeeds[keyword] = feed;
          continue;
        }
        bookmarksChanged = true;
        nextBookmarkFeeds[keyword] = {
          ...feed,
          posts: mergePostsByMap(feedPosts, updates),
        };
      }

      let usersChanged = false;
      const nextUserFeeds: Record<string, UserFeedState> = {};
      for (const [key, feed] of Object.entries(state.userFeeds)) {
        const feedPosts = feed.posts ?? [];
        const ids = new Set(feedPosts.map((post) => post.id));
        const updates = value.filter((post) => ids.has(post.id));
        if (updates.length === 0) {
          nextUserFeeds[key] = feed;
          continue;
        }
        usersChanged = true;
        nextUserFeeds[key] = {
          ...feed,
          posts: mergePostsByMap(feedPosts, updates),
        };
      }

      const detailUpdate = value.find((p) => p.id === state.post?.id);
      let nextPost = state.post;
      if (detailUpdate && state.post) {
        nextPost = mergePostsByMap([state.post], [detailUpdate])[0];
      }

      const patch: Partial<FeedStore> = {};
      if (nextPosts !== state.posts) patch.posts = nextPosts;
      if (channelsChanged) patch.channelFeeds = nextChannelFeeds;
      if (bookmarksChanged) patch.bookmarkFeedsByKeyword = nextBookmarkFeeds;
      if (usersChanged) patch.userFeeds = nextUserFeeds;
      if (nextPost !== state.post) patch.post = nextPost;
      return patch;
    }),
  removePostEverywhere: (postId) =>
    set((state) => {
      const basePosts = state.posts ?? [];
      const baseChanged = basePosts.some((post) => post.id === postId);
      const nextPosts = baseChanged
        ? basePosts.filter((post) => post.id !== postId)
        : state.posts;

      let channelsChanged = false;
      const nextChannelFeeds: Record<string, ChannelFeedState> = {};
      for (const [slug, feed] of Object.entries(state.channelFeeds)) {
        const feedPosts = feed.posts ?? [];
        const pinnedPosts = feed.pinnedPosts ?? [];
        const inPosts = feedPosts.some((post) => post.id === postId);
        const inPinned = pinnedPosts.some((post) => post.id === postId);
        if (!inPosts && !inPinned) {
          nextChannelFeeds[slug] = feed;
          continue;
        }
        channelsChanged = true;
        nextChannelFeeds[slug] = {
          ...feed,
          ...(inPosts && { posts: feedPosts.filter((post) => post.id !== postId) }),
          ...(inPinned && {
            pinnedPosts: pinnedPosts.filter((post) => post.id !== postId),
          }),
        };
      }

      let bookmarksChanged = false;
      const nextBookmarkFeeds: Record<string, BookmarkFeedState> = {};
      for (const [keyword, feed] of Object.entries(state.bookmarkFeedsByKeyword)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((post) => post.id === postId)) {
          nextBookmarkFeeds[keyword] = feed;
          continue;
        }
        bookmarksChanged = true;
        nextBookmarkFeeds[keyword] = {
          ...feed,
          posts: feedPosts.filter((post) => post.id !== postId),
        };
      }

      let usersChanged = false;
      const nextUserFeeds: Record<string, UserFeedState> = {};
      for (const [key, feed] of Object.entries(state.userFeeds)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((post) => post.id === postId)) {
          nextUserFeeds[key] = feed;
          continue;
        }
        usersChanged = true;
        nextUserFeeds[key] = {
          ...feed,
          posts: feedPosts.filter((post) => post.id !== postId),
        };
      }

      const patch: Partial<FeedStore> = {};
      if (baseChanged) patch.posts = nextPosts;
      if (channelsChanged) patch.channelFeeds = nextChannelFeeds;
      if (bookmarksChanged) patch.bookmarkFeedsByKeyword = nextBookmarkFeeds;
      if (usersChanged) patch.userFeeds = nextUserFeeds;
      return patch;
    }),
  prependPostEverywhere: (post) =>
    set((state) => {
      const nextPosts = isBannedMainFeedPost(post)
        ? (state.posts ?? [])
        : filterMainFeedPosts(mergePostsByMap(state.posts ?? [], [post], true));
      const slug = post.channel?.slug;
      const patch: Partial<FeedStore> = { posts: nextPosts };
      if (slug) {
        const feed = state.channelFeeds[slug] ?? createEmptyChannelFeed();
        patch.channelFeeds = {
          ...state.channelFeeds,
          [slug]: { ...feed, posts: mergePostsByMap(feed.posts ?? [], [post], true) },
        };
      }
      return patch;
    }),
  findPostById: (postId) => {
    const state = get();
    const fromDefault = (state.posts ?? []).find((post) => post.id === postId);
    if (fromDefault) return fromDefault;
    for (const feed of Object.values(state.channelFeeds)) {
      const found = (feed.posts ?? []).find((post) => post.id === postId);
      if (found) return found;
    }
    for (const feed of Object.values(state.userFeeds)) {
      const found = (feed.posts ?? []).find((post) => post.id === postId);
      if (found) return found;
    }
    for (const feed of Object.values(state.bookmarkFeedsByKeyword)) {
      const found = (feed.posts ?? []).find((post) => post.id === postId);
      if (found) return found;
    }
    if (state.post?.id === postId) return state.post;
    return undefined;
  },

  applyPostPatch: (postId, snapshot) =>
    set((state) => {
      const patch = streamSnapshotToPostPatch(snapshot);
      const basePosts = state.posts ?? [];
      const baseIdx = basePosts.findIndex((p) => p.id === postId);
      const detailMatch = state.post?.id === postId;

      let nextPosts = state.posts;
      if (baseIdx >= 0) {
        nextPosts = basePosts.map((p) =>
          p.id === postId ? mergePostWithPatch(p, patch) : p,
        );
      }

      let channelsChanged = false;
      const nextChannelFeeds: Record<string, ChannelFeedState> = {};
      for (const [slug, feed] of Object.entries(state.channelFeeds)) {
        const feedPosts = feed.posts ?? [];
        const idx = feedPosts.findIndex((p) => p.id === postId);
        if (idx < 0) {
          nextChannelFeeds[slug] = feed;
          continue;
        }
        channelsChanged = true;
        nextChannelFeeds[slug] = {
          ...feed,
          posts: feedPosts.map((p) =>
            p.id === postId ? mergePostWithPatch(p, patch) : p,
          ),
        };
      }

      let bookmarksChanged = false;
      const nextBookmarkFeeds: Record<string, BookmarkFeedState> = {};
      for (const [keyword, feed] of Object.entries(state.bookmarkFeedsByKeyword)) {
        const feedPosts = feed.posts ?? [];
        const idx = feedPosts.findIndex((p) => p.id === postId);
        if (idx < 0) {
          nextBookmarkFeeds[keyword] = feed;
          continue;
        }
        bookmarksChanged = true;
        nextBookmarkFeeds[keyword] = {
          ...feed,
          posts: feedPosts.map((p) =>
            p.id === postId ? mergePostWithPatch(p, patch) : p,
          ),
        };
      }

      let usersChanged = false;
      const nextUserFeeds: Record<string, UserFeedState> = {};
      for (const [key, feed] of Object.entries(state.userFeeds)) {
        const feedPosts = feed.posts ?? [];
        const idx = feedPosts.findIndex((p) => p.id === postId);
        if (idx < 0) {
          nextUserFeeds[key] = feed;
          continue;
        }
        usersChanged = true;
        nextUserFeeds[key] = {
          ...feed,
          posts: feedPosts.map((p) =>
            p.id === postId ? mergePostWithPatch(p, patch) : p,
          ),
        };
      }

      let nextPost = state.post;
      if (detailMatch && state.post) {
        nextPost = mergePostWithPatch(state.post, patch);
      }

      const storePatch: Partial<FeedStore> = {};
      if (nextPosts !== state.posts) storePatch.posts = nextPosts;
      if (channelsChanged) storePatch.channelFeeds = nextChannelFeeds;
      if (bookmarksChanged) storePatch.bookmarkFeedsByKeyword = nextBookmarkFeeds;
      if (usersChanged) storePatch.userFeeds = nextUserFeeds;
      if (nextPost !== state.post) storePatch.post = nextPost;

      if (
        baseIdx < 0 &&
        !channelsChanged &&
        !bookmarksChanged &&
        !usersChanged &&
        !detailMatch &&
        Object.keys(storePatch).length === 0
      ) {
        return {};
      }
      return storePatch;
    }),

  incrementPostCommentCount: (postId, delta) =>
    set((state) => {
      const bump = (p: SafePost) =>
        p.id === postId
          ? {
              ...p,
              commentCount: Math.max(0, p.commentCount + delta),
            }
          : p;

      const basePosts = state.posts ?? [];
      const baseIdx = basePosts.findIndex((p) => p.id === postId);
      let nextPosts = state.posts;
      if (baseIdx >= 0) {
        nextPosts = basePosts.map(bump);
      }

      let channelsChanged = false;
      const nextChannelFeeds: Record<string, ChannelFeedState> = {};
      for (const [slug, feed] of Object.entries(state.channelFeeds)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((p) => p.id === postId)) {
          nextChannelFeeds[slug] = feed;
          continue;
        }
        channelsChanged = true;
        nextChannelFeeds[slug] = {
          ...feed,
          posts: feedPosts.map(bump),
        };
      }

      let bookmarksChanged = false;
      const nextBookmarkFeeds: Record<string, BookmarkFeedState> = {};
      for (const [keyword, feed] of Object.entries(state.bookmarkFeedsByKeyword)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((p) => p.id === postId)) {
          nextBookmarkFeeds[keyword] = feed;
          continue;
        }
        bookmarksChanged = true;
        nextBookmarkFeeds[keyword] = {
          ...feed,
          posts: feedPosts.map(bump),
        };
      }

      let usersChanged = false;
      const nextUserFeeds: Record<string, UserFeedState> = {};
      for (const [key, feed] of Object.entries(state.userFeeds)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((p) => p.id === postId)) {
          nextUserFeeds[key] = feed;
          continue;
        }
        usersChanged = true;
        nextUserFeeds[key] = {
          ...feed,
          posts: feedPosts.map(bump),
        };
      }

      let nextPost = state.post;
      if (state.post?.id === postId) {
        nextPost = bump(state.post);
      }

      const patch: Partial<FeedStore> = {};
      if (nextPosts !== state.posts) patch.posts = nextPosts;
      if (channelsChanged) patch.channelFeeds = nextChannelFeeds;
      if (bookmarksChanged) patch.bookmarkFeedsByKeyword = nextBookmarkFeeds;
      if (usersChanged) patch.userFeeds = nextUserFeeds;
      if (nextPost !== state.post) patch.post = nextPost;

      if (
        baseIdx < 0 &&
        !channelsChanged &&
        !bookmarksChanged &&
        !usersChanged &&
        state.post?.id !== postId &&
        Object.keys(patch).length === 0
      ) {
        return {};
      }
      return patch;
    }),

  applyReactionSummaryToPost: (postId, summary) =>
    set((state) => {
      const bump = (p: SafePost) =>
        p.id === postId
          ? {
              ...p,
              reactionCount: summary.reactionCount,
              likeCount: summary.likeCount,
              reactions: toReactionEntries(summary),
            }
          : p;

      const basePosts = state.posts ?? [];
      const baseIdx = basePosts.findIndex((p) => p.id === postId);
      let nextPosts = state.posts;
      if (baseIdx >= 0) {
        nextPosts = basePosts.map(bump);
      }

      let channelsChanged = false;
      const nextChannelFeeds: Record<string, ChannelFeedState> = {};
      for (const [slug, feed] of Object.entries(state.channelFeeds)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((p) => p.id === postId)) {
          nextChannelFeeds[slug] = feed;
          continue;
        }
        channelsChanged = true;
        nextChannelFeeds[slug] = {
          ...feed,
          posts: feedPosts.map(bump),
        };
      }

      let bookmarksChanged = false;
      const nextBookmarkFeeds: Record<string, BookmarkFeedState> = {};
      for (const [keyword, feed] of Object.entries(state.bookmarkFeedsByKeyword)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((p) => p.id === postId)) {
          nextBookmarkFeeds[keyword] = feed;
          continue;
        }
        bookmarksChanged = true;
        nextBookmarkFeeds[keyword] = {
          ...feed,
          posts: feedPosts.map(bump),
        };
      }

      let usersChanged = false;
      const nextUserFeeds: Record<string, UserFeedState> = {};
      for (const [key, feed] of Object.entries(state.userFeeds)) {
        const feedPosts = feed.posts ?? [];
        if (!feedPosts.some((p) => p.id === postId)) {
          nextUserFeeds[key] = feed;
          continue;
        }
        usersChanged = true;
        nextUserFeeds[key] = {
          ...feed,
          posts: feedPosts.map(bump),
        };
      }

      let nextPost = state.post;
      if (state.post?.id === postId) {
        nextPost = bump(state.post);
      }

      const patch: Partial<FeedStore> = {};
      if (nextPosts !== state.posts) patch.posts = nextPosts;
      if (channelsChanged) patch.channelFeeds = nextChannelFeeds;
      if (bookmarksChanged) patch.bookmarkFeedsByKeyword = nextBookmarkFeeds;
      if (usersChanged) patch.userFeeds = nextUserFeeds;
      if (nextPost !== state.post) patch.post = nextPost;

      if (
        baseIdx < 0 &&
        !channelsChanged &&
        !bookmarksChanged &&
        !usersChanged &&
        state.post?.id !== postId &&
        Object.keys(patch).length === 0
      ) {
        return {};
      }
      return patch;
    }),

  // 포스트 파일
  setFilesById: (value) => set({ filesById: value }),
  addFilesById: (value) =>
    set((state) => ({
      filesById: { ...state.filesById, ...value },
    })),

  // 포스트 코드블록
  setCodeHtmlsById: (value) => set({ codeHtmlsById: value }),
  addCodeHtmlsById: (value) =>
    set((state) => ({
      codeHtmlsById: { ...state.codeHtmlsById, ...value },
    })),
  setCodeHtmlsByPostId: (value) => set({ codeHtmlsByPostId: value }),
  addCodeHtmlsByPostId: (value) =>
    set((state) => ({
      codeHtmlsByPostId: { ...state.codeHtmlsByPostId, ...value },
    })),

  // 포스트 페이월
  setPaywallsByKey: (value) => set({ paywallsByKey: value }),
  addPaywallsByKey: (value) =>
    set((state) => ({
      paywallsByKey: { ...state.paywallsByKey, ...value },
    })),
  setPaywallsByPostId: (value) => set({ paywallsByPostId: value }),
  addPaywallsByPostId: (value) =>
    set((state) => ({
      paywallsByPostId: { ...state.paywallsByPostId, ...value },
    })),

  // 포스트 페이월 잠긴 정보
  setLockedPaywallsByKey: (value) => set({ lockedPaywallsByKey: value }),
  addLockedPaywallsByKey: (value) =>
    set((state) => ({
      lockedPaywallsByKey: { ...state.lockedPaywallsByKey, ...value },
    })),
  setLockedPaywallsByPostId: (value) => set({ lockedPaywallsByPostId: value }),
  addLockedPaywallsByPostId: (value) =>
    set((state) => ({
      lockedPaywallsByPostId: { ...state.lockedPaywallsByPostId, ...value },
    })),

  // 포스트 상세
  setPost: (value) => set({ post: value }),

  // 풀스크린
  setFullscreen: (value) => set({ fullscreen: value }),

  // 스크롤 관리
  setScrollRef: (ref) => set({ scrollRef: ref }),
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
  requestRestoreListScroll: () => set({ shouldRestoreListScroll: true }),
  consumeRestoreListScroll: () => set({ shouldRestoreListScroll: false }),
  setPendingAdjust: (value) => set({ pendingAdjust: value }),
  setMainListFeedKey: (value) => set({ mainListFeedKey: value }),
}));
