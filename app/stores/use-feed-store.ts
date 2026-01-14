import { create } from 'zustand';

import type {
  ClientNews,
  ClientPaywallContent,
  ClientSocial,
  ClientSocialDraft,
} from '~/hooks/use-feed/types/feed';
import type { PaywallContentsByKey } from '~/lib/social-note/types/social-block';
import { bts } from '~/lib/utils';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

export enum FeedTab {
  POSTS = 'posts',
  INSIGHTS = 'insights',
  NEWS = 'news',
}

type ScrollByTab = Partial<Record<FeedTab, number>>;

// * Feed Store
interface FeedStore {
  feedTab: FeedTab;
  handleFeedTabChange: (value: FeedTab) => void;
  social: ClientSocial | null;
  prevSocialId: string | null;
  handleSocialChange: (value: ClientSocial | null) => void;
  fullscreen: boolean;
  handleFullscreenChange: (value: boolean) => void;

  // 작성 중인 포스트
  socialDraft?: ClientSocialDraft | null;
  setSocialDraft?: (value: ClientSocialDraft | undefined) => void;
  draftPaywallContents?: ClientPaywallContent[] | null;
  setDraftPaywallContents?: (value: ClientPaywallContent[] | null) => void;

  // 옵션
  feedAssets: ClientAssetStat[] | null;
  handleFeedAssetsChange: (assets: ClientAssetStat[] | null) => void;

  // 포스트
  posts: ClientSocial[]; // 초기 로드된 포스트
  setPosts: (value: ClientSocial[]) => void;
  addPosts: (value: ClientSocial[]) => void;
  prependPosts: (value: ClientSocial[]) => void;
  updatePosts: (value: ClientSocial[]) => void;
  postsCursor: string | null;
  setPostsCursor: (value: string | null) => void;
  newPostsCount: number | null;
  setNewPostsCount: (value: number | null) => void;
  addNewPostsCount: (value: number) => void;
  // Paywall contents (유료 컨텐츠)
  paywallContentsByKey: PaywallContentsByKey | null;
  setPaywallContentsByKey: (value: PaywallContentsByKey | null) => void;
  addPaywallContentsByKey: (value: PaywallContentsByKey) => void;
  allowedPaywallKeys: Set<string> | null;
  setAllowedPaywallKeys: (value: Set<string> | null) => void;
  addAllowedPaywallKey: (key: string) => void;
  hasAllowedPaywallKey: (key: string) => boolean;

  // 인사이트
  insights: ClientNews[] | null;
  setInsights: (value: ClientNews[] | null) => void;
  addInsights: (value: ClientNews[]) => void;
  prependInsights: (value: ClientNews[]) => void;
  insightsCursor: string | null;
  setInsightsCursor: (value: string | null) => void;
  newInsightsCount: number | null;
  setNewInsightsCount: (value: number | null) => void;

  // 뉴스
  news: ClientNews[] | null;
  setNews: (value: ClientNews[] | null) => void;
  addNews: (value: ClientNews[]) => void;
  newsCursor: string | null;
  setNewsCursor: (value: string | null) => void;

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

  // 작성 중인 포스트
  socialDraft: undefined, // 아직 pending 중일때 undefined, resolved 후 null 또는 ClientSocial
  setSocialDraft: (value) => set({ socialDraft: value }),
  draftPaywallContents: null,
  setDraftPaywallContents: (value) => set({ draftPaywallContents: value }),

  // 옵션
  feedAssets: null,
  handleFeedAssetsChange: (assets) => set({ feedAssets: assets }),

  // 포스트
  posts: [],
  setPosts: (value) => set({ posts: value }),
  addPosts: (value) => set((state) => ({ posts: [...state.posts, ...value] })),
  prependPosts: (value) => set((state) => ({ posts: [...value, ...state.posts] })),
  updatePosts: (value) =>
    set((state) => {
      const postsMap = new Map<string, ClientSocial>();
      state.posts.forEach((post) => {
        postsMap.set(bts(post._id), post);
      });
      value.forEach((post) => {
        postsMap.set(bts(post._id), post);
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
  // Paywall contents (유료 컨텐츠)
  // paywallContentsByKey: null,
  paywallContentsByKey: {
    ['2519762c-dcf8-4785-b63d-7271b6b4659f']: {
      _id: '6965da0373f9372dfc81b6ac',
      key: '2519762c-dcf8-4785-b63d-7271b6b4659f',
      socialDocId: '6965da017b13f536e1c4ded7',
      structure: {
        blocks: [
          {
            type: 'paragraph',
            children: [
              {
                type: 'text',
                text: '이것은 유료 콘텐츠의 예시입니다. 이 콘텐츠는 유료 구독자만 접근할 수 있습니다.',
              },
            ],
          },
        ],
      },
      createdAt: new Date('2024-06-01T12:00:00Z'),
      updatedAt: new Date('2024-06-01T12:00:00Z'),
    },
  },
  setPaywallContentsByKey: (value) => set({ paywallContentsByKey: value }),
  addPaywallContentsByKey: (value) =>
    set((state) => ({
      paywallContentsByKey: {
        ...(state.paywallContentsByKey || {}),
        ...value,
      },
    })),
  // allowedPaywallKeys: null,
  allowedPaywallKeys: new Set<string>(['2519762c-dcf8-4785-b63d-7271b6b4659f']),
  setAllowedPaywallKeys: (value) => set({ allowedPaywallKeys: value }),
  addAllowedPaywallKey: (key) =>
    set((state) => {
      const next = new Set(state.allowedPaywallKeys || []);
      next.add(key);
      return { allowedPaywallKeys: next };
    }),
  hasAllowedPaywallKey: (key) => {
    const allowedKeys = get().allowedPaywallKeys;
    if (!allowedKeys) return false;
    return allowedKeys.has(key);
  },

  // 인사이트
  insights: null,
  setInsights: (value) => set({ insights: value }),
  addInsights: (value) =>
    set((state) => ({ insights: [...(state.insights || []), ...value] })),
  prependInsights: (value) =>
    set((state) => ({ insights: [...value, ...(state.insights || [])] })),
  insightsCursor: null,
  setInsightsCursor: (value) => set({ insightsCursor: value }),
  newInsightsCount: null,
  setNewInsightsCount: (value) => set({ newInsightsCount: value }),

  // 뉴스
  news: null,
  setNews: (value) => set({ news: value }),
  addNews: (value) => set((state) => ({ news: [...state.news, ...value] })),
  newsCursor: null,
  setNewsCursor: (value) => set({ newsCursor: value }),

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
