// /* eslint-disable react-hooks/exhaustive-deps */
// import { useEffect, useRef } from 'react';

// import { OrderBy, SocialType } from '~/common/constants';
// import type { ClientNews, ClientSocial } from '~/common/types/client-data.types';
// import { useLanguage } from '~/hooks/use-language';
// import type {
//   PaywallContentsByKey,
//   PaywallPreviewsByKey,
//   SocialPaywallContent,
// } from '~/lib/social-note/types/social-block';
// import { bts, fetchJson, formatQuery } from '~/lib/utils';
// import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
// import { useFeedStore } from '~/stores/use-feed-store';
// import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';
// import { useStreamStore } from '~/stores/use-stream-store';

// import useRootLoaderData from '../use-root-loader-data';

// export default function useFeed() {
//   const store = useFeedStore();
//   const sideBarStore = useSideBarStore();
//   const [language] = useLanguage();
//   const { user } = useRootLoaderData();

//   // 피드 상세
//   const {
//     socialDetails,
//     socialDraft,
//     posts: initialPosts,
//     insights: initialInsights,
//     news: initialNews,
//   } = useDefaultLoaderData();
//   const { social, paywallContents, paywallContentPreviews } = socialDetails || {
//     social: null,
//     paywallContents: null,
//     paywallContentPreviews: null,
//   };
//   const socialInitialized = useRef(false); // useEffect 반복 실행 방지
//   useEffect(() => {
//     if (social instanceof Promise) {
//       socialInitialized.current = false;
//       social
//         .then((data) => {
//           if (!socialInitialized.current) {
//             store.handleSocialChange(data as ClientNews);
//             store.setSocialPaywallContentsByKey(
//               paywallContents
//                 ? (paywallContents.reduce((acc, pc) => {
//                     acc[pc.key] = pc as SocialPaywallContent;
//                     return acc;
//                   }, {} as PaywallContentsByKey) as PaywallContentsByKey)
//                 : null,
//             );
//             store.setAllowedSocialPaywallKeys(
//               paywallContents ? new Set(paywallContents.map((pc) => pc.key)) : null,
//             );
//             store.setSocialPaywallPreviewsByKey(
//               paywallContentPreviews
//                 ? (paywallContentPreviews.reduce((acc, pc) => {
//                     acc[pc.key] = pc;
//                     return acc;
//                   }, {} as PaywallPreviewsByKey) as PaywallPreviewsByKey)
//                 : null,
//             );
//             socialInitialized.current = true;
//           }
//         })
//         .catch((error) => console.error(error));
//     } else {
//       store.handleSocialChange(social as unknown as ClientNews);
//       store.setSocialPaywallContentsByKey(
//         paywallContents
//           ? (paywallContents.reduce((acc, pc) => {
//               acc[pc.key] = pc as SocialPaywallContent;
//               return acc;
//             }, {} as PaywallContentsByKey) as PaywallContentsByKey)
//           : null,
//       );
//       store.setAllowedSocialPaywallKeys(
//         paywallContents ? new Set(paywallContents.map((pc) => pc.key)) : null,
//       );
//       store.setSocialPaywallPreviewsByKey(
//         paywallContentPreviews
//           ? (paywallContentPreviews.reduce((acc, pc) => {
//               acc[pc.key] = pc;
//               return acc;
//             }, {} as PaywallPreviewsByKey) as PaywallPreviewsByKey)
//           : null,
//       );
//       socialInitialized.current = true;
//     }
//   }, [social]);
//   const socialDraftInitialized = useRef(false); // useEffect 반복 실행 방지
//   useEffect(() => {
//     if (socialDraft instanceof Promise) {
//       socialDraftInitialized.current = false;
//       socialDraft
//         .then((data) => {
//           if (!socialDraftInitialized.current) {
//             if (data.social) {
//               store.setSocialDraft(data.social);
//             }
//             if (data.paywallContents && data.paywallContents.length > 0) {
//               store.setDraftPaywallContents(data.paywallContents);
//             }
//             socialDraftInitialized.current = true;
//           }
//         })
//         .catch((error) => console.error(error));
//     }
//   }, [socialDraft]);

//   // 피드 상세 변경된 경우 피드 열기
//   useEffect(() => {
//     if (
//       store.social &&
//       store.prevSocialId !== bts(store.social._id) &&
//       sideBarStore.tab !== SideBarTab.FEED
//     ) {
//       sideBarStore.handleTabChange(SideBarTab.FEED, false);
//     }
//   }, [store.social]);

//   // 포스트
//   const postsInitialized = useRef(false); // useEffect 반복 실행 방지
//   useEffect(() => {
//     if (initialPosts instanceof Promise) {
//       initialPosts
//         .then((data) => {
//           if (!postsInitialized.current && data.items) {
//             store.setPosts(data.items as ClientSocial[]);
//             store.setPostsCursor(data.cursor || null);
//             if (data.paywallContents && data.paywallContents.length > 0) {
//               const keys: string[] = [];
//               store.setPaywallContentsByKey(
//                 data.paywallContents.reduce((acc, pc) => {
//                   acc[pc.key] = pc as SocialPaywallContent;
//                   keys.push(pc.key);
//                   return acc;
//                 }, {} as PaywallContentsByKey),
//               );
//               store.setAllowedPaywallKeys(new Set(keys));
//             }
//             if (data.paywallContentPreviews && data.paywallContentPreviews.length > 0) {
//               store.setPaywallPreviewsByKey(
//                 data.paywallContentPreviews.reduce((acc, pc) => {
//                   acc[pc.key] = pc;
//                   return acc;
//                 }, {} as PaywallPreviewsByKey),
//               );
//             }
//             postsInitialized.current = true;
//           }
//         })
//         .catch((error) => console.error(error));
//     }
//   }, [initialPosts]);

//   // 인사이트
//   const insightsInitialized = useRef(false); // useEffect 반복 실행 방지
//   useEffect(() => {
//     if (
//       (!store.feedAssets || store.feedAssets.length === 0) &&
//       initialInsights instanceof Promise
//     ) {
//       initialInsights
//         .then((data) => {
//           if (!insightsInitialized.current && data.items) {
//             store.setInsights(data.items as unknown as ClientNews[]);
//             store.setInsightsCursor(data.cursor || null);
//             insightsInitialized.current = true;
//           }
//         })
//         .catch((error) => console.error(error));
//     }
//   }, [initialInsights]);
//   useEffect(() => {
//     if (insightsInitialized.current) {
//       store.setInsights(null);
//       store.setInsightsCursor(null);
//       insightsInitialized.current = false;
//       const query = formatQuery({
//         orderBy: OrderBy.DESC,
//         types: [SocialType.RESEARCH],
//         lang: language,
//         limit: 20,
//         ...(store.feedAssets?.length > 0 && {
//           symbols: store.feedAssets.map((fa) => fa.asset.symbol),
//         }),
//       });
//       fetchJson(`/api/socials/news?${query}`)
//         .then((data) => {
//           if (data.message) return console.error(data.message);
//           if (data.items) {
//             store.setInsights(data.items as unknown as ClientNews[]);
//             store.setInsightsCursor(data.cursor || null);
//           }
//         })
//         .catch((error) => console.error(error))
//         .finally(() => {
//           insightsInitialized.current = true;
//         });
//     }
//   }, [store.feedAssets]);

//   // 뉴스
//   const newsInitialized = useRef(false); // useEffect 반복 실행 방지
//   useEffect(() => {
//     if (
//       (!store.feedAssets || store.feedAssets.length === 0) &&
//       initialNews instanceof Promise
//     ) {
//       initialNews
//         .then((data) => {
//           if (!newsInitialized.current && data.items) {
//             store.setNews(data.items as unknown as ClientNews[]);
//             store.setNewsCursor(data.cursor || null);
//             newsInitialized.current = true;
//           }
//         })
//         .catch((error) => console.error(error));
//     }
//   }, [initialNews]);
//   useEffect(() => {
//     if (newsInitialized.current) {
//       store.setNews(null);
//       store.setNewsCursor(null);
//       newsInitialized.current = false;
//       const query = formatQuery({
//         orderBy: OrderBy.DESC,
//         types: [SocialType.NEWS],
//         lang: language,
//         limit: 20,
//         ...(store.feedAssets?.length > 0 && {
//           symbols: store.feedAssets.map((fa) => fa.asset.symbol),
//         }),
//       });
//       fetchJson(`/api/socials/news?${query}`)
//         .then((data) => {
//           if (data.message) return console.error(data.message);
//           if (data.items) {
//             store.setNews(data.items as unknown as ClientNews[]);
//             store.setNewsCursor(data.cursor || null);
//           }
//         })
//         .catch((error) => console.error(error))
//         .finally(() => {
//           newsInitialized.current = true;
//         });
//     }
//   }, [store.feedAssets]);

//   // * 스트림 스토어에서 이벤트 발견시 prepend/update 처리
//   const streamStoreMounted = useRef(false);
//   const streamStore = useStreamStore();
//   useEffect(() => {
//     if (!streamStoreMounted.current) {
//       streamStoreMounted.current = true;
//       return;
//     }
//     // 새로운 인사이트 발견시 prepend
//     const newResearches = streamStore.cryptoResearches.filter((research) => {
//       return store.feedAssets
//         ? !store.insights?.some((insight) => bts(insight._id) === research.doc._id) &&
//             store.feedAssets.map((fa) => fa.asset.symbol).includes(research.assetSymbol)
//         : !store.insights?.some((insight) => bts(insight._id) === research.doc._id);
//     });
//     if (newResearches.length > 0) {
//       const el = store.scrollRef.current;
//       if (el) {
//         store.setPendingAdjust({
//           prevScrollHeight: el.scrollHeight,
//           prevScrollTop: el.scrollTop,
//           shouldAdjust: true, // 현재 화면 위치 유지
//         });
//       }
//       store.prependInsights(newResearches.map((research) => research.doc));
//       store.setNewInsightsCount(newResearches.length);
//     }
//     // 새로운 포스트 발견시 prepend
//     const newPosts = streamStore.createdPosts.filter((post) => {
//       return (
//         (post.lang as string) === language &&
//         !store.posts?.some((p) => bts(p._id) === post.docId)
//       );
//     });
//     if (newPosts.length > 0) {
//       const el = store.scrollRef.current;
//       if (el) {
//         store.setPendingAdjust({
//           prevScrollHeight: el.scrollHeight,
//           prevScrollTop: el.scrollTop,
//           shouldAdjust: true, // 현재 화면 위치 유지
//         });
//       }
//       store.prependPosts(newPosts);
//       store.setNewPostsCount(newPosts.length);
//       // 내 포스트인 경우 유료 컨텐츠 자동 로드
//       const myPosts = newPosts.filter((p) => p.author.id === user?.id);
//       if (myPosts.length > 0) {
//         for (const p of myPosts) {
//           const paywallKeys = p.structure.blocks
//             .filter((b) => b.type === 'paywall')
//             .map((b) => b.key);
//           for (const key of paywallKeys) {
//             fetchJson(`/api/socials/${bts(p._id)}/paywalls?key=${key}`)
//               .then((data) => {
//                 if (data) {
//                   store.addPaywallContentsByKey({ [key]: data });
//                   store.addAllowedPaywallKey(key);
//                 }
//               })
//               .catch((error) => {
//                 console.error(error);
//               });
//           }
//         }
//       }
//     }
//   }, [streamStore]);

//   return store;
// }
