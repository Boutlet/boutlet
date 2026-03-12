// import { create } from 'zustand';

// import type {
//   ClientNews,
//   ClientPaywallContent,
//   ClientSocial,
//   ClientSocialDraft,
// } from '~/common/types/client-data.types';
// import type {
//   PaywallContentsByKey,
//   PaywallPreviewsByKey,
// } from '~/lib/social-note/types/social-block';
// import { bts } from '~/lib/utils';
// import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

// export enum FeedTab {
//   POSTS = 'posts',
//   INSIGHTS = 'insights',
//   NEWS = 'news',
// }

// type ScrollByTab = Partial<Record<FeedTab, number>>;

// // * Feed Store
// interface FeedStore {
//   feedTab: FeedTab;
//   handleFeedTabChange: (value: FeedTab) => void;
//   // 피드 상세
//   social: ClientSocial | null;
//   prevSocialId: string | null;
//   handleSocialChange: (value: ClientSocial | null) => void;
//   socialPaywallContentsByKey: PaywallContentsByKey | null;
//   setSocialPaywallContentsByKey: (value: PaywallContentsByKey | null) => void;
//   allowedSocialPaywallKeys: Set<string> | null;
//   setAllowedSocialPaywallKeys: (value: Set<string> | null) => void;
//   hasAllowedSocialPaywallKey: (key: string) => boolean;
//   socialPaywallPreviewsByKey: PaywallPreviewsByKey | null;
//   setSocialPaywallPreviewsByKey: (value: PaywallPreviewsByKey | null) => void;
//   fullscreen: boolean;
//   handleFullscreenChange: (value: boolean) => void;

//   // 작성 중인 포스트
//   socialDraft?: ClientSocialDraft | null;
//   setSocialDraft?: (value: ClientSocialDraft | undefined) => void;
//   draftPaywallContents?: ClientPaywallContent[] | null;
//   setDraftPaywallContents?: (value: ClientPaywallContent[] | null) => void;

//   // 옵션
//   feedAssets: CryptoAsset[] | null;
//   handleFeedAssetsChange: (assets: CryptoAsset[] | null) => void;

//   // 포스트
//   posts: ClientSocial[]; // 초기 로드된 포스트
//   setPosts: (value: ClientSocial[]) => void;
//   addPosts: (value: ClientSocial[]) => void;
//   prependPosts: (value: ClientSocial[]) => void;
//   updatePosts: (value: ClientSocial[]) => void;
//   postsCursor: string | null;
//   setPostsCursor: (value: string | null) => void;
//   newPostsCount: number | null;
//   setNewPostsCount: (value: number | null) => void;
//   addNewPostsCount: (value: number) => void;
//   // Paywall contents (유료 컨텐츠)
//   paywallContentsByKey: PaywallContentsByKey | null;
//   setPaywallContentsByKey: (value: PaywallContentsByKey | null) => void;
//   addPaywallContentsByKey: (value: PaywallContentsByKey) => void;
//   allowedPaywallKeys: Set<string> | null;
//   setAllowedPaywallKeys: (value: Set<string> | null) => void;
//   addAllowedPaywallKey: (key: string) => void;
//   addAllowedPaywallKeys: (keys: string[]) => void;
//   hasAllowedPaywallKey: (key: string) => boolean;
//   paywallPreviewsByKey: PaywallPreviewsByKey | null;
//   setPaywallPreviewsByKey: (value: PaywallPreviewsByKey | null) => void;
//   addPaywallPreviewsByKey: (value: PaywallPreviewsByKey) => void;

//   // 인사이트
//   insights: ClientNews[] | null;
//   setInsights: (value: ClientNews[] | null) => void;
//   addInsights: (value: ClientNews[]) => void;
//   prependInsights: (value: ClientNews[]) => void;
//   insightsCursor: string | null;
//   setInsightsCursor: (value: string | null) => void;
//   newInsightsCount: number | null;
//   setNewInsightsCount: (value: number | null) => void;

//   // 뉴스
//   news: ClientNews[] | null;
//   setNews: (value: ClientNews[] | null) => void;
//   addNews: (value: ClientNews[]) => void;
//   newsCursor: string | null;
//   setNewsCursor: (value: string | null) => void;

//   // 스크롤
//   scrollRef: React.RefObject<HTMLDivElement>;
//   setScrollRef: (ref: React.RefObject<HTMLDivElement>) => void;
//   listScrollByTab: ScrollByTab;
//   setListScroll: (tab: FeedTab, top: number) => void;
//   getListScroll: (tab: FeedTab) => number;
//   clearListScroll: (tab?: FeedTab) => void;
//   pendingAdjust: {
//     prevScrollHeight: number;
//     prevScrollTop: number;
//     shouldAdjust: boolean;
//   } | null;
//   setPendingAdjust: (
//     value: {
//       prevScrollHeight: number;
//       prevScrollTop: number;
//       shouldAdjust: boolean;
//     } | null,
//   ) => void;
// }

// export const useFeedStore = create<FeedStore>((set, get) => ({
//   feedTab: FeedTab.POSTS,
//   handleFeedTabChange: (value) => set({ feedTab: value }),
//   // 피드 상세
//   social: null,
//   prevSocialId: null,
//   handleSocialChange: (value) =>
//     set((prev) => {
//       return {
//         social: value,
//         prevSocialId: prev.social?._id ? bts(prev.social?._id) : null,
//       };
//     }),
//   socialPaywallContentsByKey: null,
//   setSocialPaywallContentsByKey: (value) => set({ socialPaywallContentsByKey: value }),
//   allowedSocialPaywallKeys: null,
//   setAllowedSocialPaywallKeys: (value) => set({ allowedSocialPaywallKeys: value }),
//   hasAllowedSocialPaywallKey: (key) => {
//     const allowedKeys = get().allowedSocialPaywallKeys;
//     if (!allowedKeys) return false;
//     return allowedKeys.has(key);
//   },
//   socialPaywallPreviewsByKey: null,
//   setSocialPaywallPreviewsByKey: (value) => set({ socialPaywallPreviewsByKey: value }),
//   fullscreen: false,
//   handleFullscreenChange: (value) => set({ fullscreen: value }),

//   // 작성 중인 포스트
//   socialDraft: undefined, // 아직 pending 중일때 undefined, resolved 후 null 또는 ClientSocial
//   setSocialDraft: (value) => set({ socialDraft: value }),
//   draftPaywallContents: null,
//   setDraftPaywallContents: (value) => set({ draftPaywallContents: value }),

//   // 옵션
//   feedAssets: null,
//   handleFeedAssetsChange: (assets) => set({ feedAssets: assets }),

//   // 포스트
//   posts: [],
//   setPosts: (value) => set({ posts: value }),
//   addPosts: (value) => set((state) => ({ posts: [...state.posts, ...value] })),
//   prependPosts: (value) => set((state) => ({ posts: [...value, ...state.posts] })),
//   updatePosts: (value) =>
//     set((state) => {
//       const postsMap = new Map<string, ClientSocial>();
//       state.posts.forEach((post) => {
//         postsMap.set(bts(post._id), post);
//       });
//       value.forEach((post) => {
//         postsMap.set(bts(post._id), post);
//       });
//       return { posts: Array.from(postsMap.values()) };
//     }),
//   postsCursor: null,
//   setPostsCursor: (value) => set({ postsCursor: value }),
//   newPostsCount: null,
//   setNewPostsCount: (value) => set({ newPostsCount: value }),
//   addNewPostsCount: (value) =>
//     set((state) => ({
//       newPostsCount: (state.newPostsCount || 0) + value,
//     })),
//   // Paywall contents (유료 컨텐츠)
//   paywallContentsByKey: null,
//   setPaywallContentsByKey: (value) => set({ paywallContentsByKey: value }),
//   addPaywallContentsByKey: (value) =>
//     set((state) => ({
//       socialPaywallContentsByKey: {
//         ...(state.socialPaywallContentsByKey || {}),
//         ...value,
//       },
//       paywallContentsByKey: {
//         ...(state.paywallContentsByKey || {}),
//         ...value,
//       },
//     })),
//   allowedPaywallKeys: null,
//   setAllowedPaywallKeys: (value) => set({ allowedPaywallKeys: value }),
//   addAllowedPaywallKey: (key) =>
//     set((state) => {
//       const nextAllowedSocialPaywallKeys = new Set(state.allowedSocialPaywallKeys || []);
//       nextAllowedSocialPaywallKeys.add(key);
//       const nextAllowedPaywallKeys = new Set(state.allowedPaywallKeys || []);
//       nextAllowedPaywallKeys.add(key);
//       return {
//         allowedSocialPaywallKeys: nextAllowedSocialPaywallKeys,
//         allowedPaywallKeys: nextAllowedPaywallKeys,
//       };
//     }),
//   addAllowedPaywallKeys: (keys: string[]) =>
//     set((state) => {
//       const nextAllowedSocialPaywallKeys = new Set(state.allowedSocialPaywallKeys || []);
//       const nextAllowedPaywallKeys = new Set(state.allowedPaywallKeys || []);
//       keys.forEach((key) => {
//         nextAllowedSocialPaywallKeys.add(key);
//         nextAllowedPaywallKeys.add(key);
//       });
//       return {
//         allowedSocialPaywallKeys: nextAllowedSocialPaywallKeys,
//         allowedPaywallKeys: nextAllowedPaywallKeys,
//       };
//     }),
//   hasAllowedPaywallKey: (key) => {
//     const allowedKeys = get().allowedPaywallKeys;
//     if (!allowedKeys) return false;
//     return allowedKeys.has(key);
//   },
//   paywallPreviewsByKey: null,
//   setPaywallPreviewsByKey: (value) => set({ paywallPreviewsByKey: value }),
//   addPaywallPreviewsByKey: (value) =>
//     set((state) => ({
//       socialPaywallPreviewsByKey: {
//         ...(state.socialPaywallPreviewsByKey || {}),
//         ...value,
//       },
//       paywallPreviewsByKey: {
//         ...(state.paywallPreviewsByKey || {}),
//         ...value,
//       },
//     })),

//   // 인사이트
//   insights: null,
//   setInsights: (value) => set({ insights: value }),
//   addInsights: (value) =>
//     set((state) => ({ insights: [...(state.insights || []), ...value] })),
//   prependInsights: (value) =>
//     set((state) => ({ insights: [...value, ...(state.insights || [])] })),
//   insightsCursor: null,
//   setInsightsCursor: (value) => set({ insightsCursor: value }),
//   newInsightsCount: null,
//   setNewInsightsCount: (value) => set({ newInsightsCount: value }),

//   // 뉴스
//   news: null,
//   setNews: (value) => set({ news: value }),
//   addNews: (value) => set((state) => ({ news: [...state.news, ...value] })),
//   newsCursor: null,
//   setNewsCursor: (value) => set({ newsCursor: value }),

//   // 스크롤
//   scrollRef: { current: null },
//   setScrollRef: (ref) => set({ scrollRef: ref }),
//   listScrollByTab: {},
//   setListScroll: (tab, top) =>
//     set((s) => ({
//       listScrollByTab: { ...s.listScrollByTab, [tab]: top },
//     })),
//   getListScroll: (tab) => get().listScrollByTab[tab] ?? 0,
//   clearListScroll: (tab) =>
//     set((s) => {
//       if (!tab) return { listScrollByTab: {} };
//       const next = { ...s.listScrollByTab };
//       delete next[tab];
//       return { listScrollByTab: next };
//     }),
//   pendingAdjust: null,
//   setPendingAdjust: (value) => set({ pendingAdjust: value }),
// }));
