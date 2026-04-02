// import { memo, useEffect, useLayoutEffect, useMemo, useState } from 'react';
// import { flushSync } from 'react-dom';

// import type { Language } from '~/common/config';
// import { OrderBy, SocialType } from '~/common/constants';
// import type { ClientSocial } from '~/common/types/client-data.types';
// import { Badge } from '~/components/ui/badge';
// import { Button } from '~/components/ui/button';
// import { Skeleton } from '~/components/ui/skeleton';
// import useEasyFetcher from '~/hooks/use-easy-fetcher';
// import type { FeedType } from '~/hooks/use-feed/types/feed.types';
// import { useLanguage } from '~/hooks/use-language';
// import useObserver from '~/hooks/use-observer';
// import useQueries from '~/hooks/use-queries';
// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import { getTimeAgo } from '~/lib/date';
// import { bts, cn, formatQuery } from '~/lib/utils';
// import type { loader as socialListLoader } from '~/routes/apis/socials/social-list';

// interface FeedNewsProps {
//   feed: FeedType;
//   scrollRef: React.RefObject<HTMLDivElement>;
// }

// export default memo(function FeedInsights({ feed, scrollRef }: FeedNewsProps) {
//   const { t } = useRootLoaderData();
//   const [language] = useLanguage();
//   const [, setQueries] = useQueries<{
//     feed?: string;
//   }>();

//   // 뉴스 클릭
//   const {
//     feedTab,
//     feedAssets,
//     insights,
//     addInsights,
//     insightsCursor,
//     setInsightsCursor,
//     setNewInsightsCount,
//     setListScroll,
//     pendingAdjust,
//     setPendingAdjust,
//   } = feed;
//   const handleClick = (social: ClientSocial) => {
//     flushSync(() => {
//       if (scrollRef.current) {
//         setListScroll(feedTab, scrollRef.current.scrollTop);
//       }
//       setQueries(() => {
//         const params = new URLSearchParams(window.location.search);
//         params.set('feed', bts(social._id));
//         return params;
//       });
//     });
//   };

//   // 뉴스 무한스크롤
//   const [isLoading, setIsLoading] = useState(false);
//   const { fetcher, isLoading: isFetching } = useEasyFetcher<typeof socialListLoader>(
//     (data) => {
//       if ('error' in data) return console.error(data.error.message);
//       if (data.items?.length > 0) {
//         addInsights(data.items as ClientSocial[]);
//         setInsightsCursor(data.cursor || null);
//       } else {
//         setInsightsCursor(null);
//       }
//       setIsLoading(false);
//     },
//   );
//   const { observerTarget } = useObserver(
//     insights ?? [],
//     () => {
//       if (isLoading) return;
//       setIsLoading(true);
//       const query = formatQuery({
//         orderBy: OrderBy.DESC,
//         types: [SocialType.RESEARCH],
//         lang: language,
//         limit: 20,
//         cursor: insightsCursor,
//         ...(feedAssets &&
//           feedAssets.length > 0 && {
//             symbols: feedAssets.map((fa) => fa.asset.symbol),
//           }),
//       });
//       fetcher.load(`/api/socials/news?${query}`);
//     },
//     {
//       threshold: 1,
//       rootMargin: '50px',
//     },
//   );

//   // 인사이트 추가시 스크롤 위치 조정
//   useLayoutEffect(() => {
//     const el = scrollRef.current;
//     const snap = pendingAdjust;
//     if (!el || !snap) return;
//     setPendingAdjust(null);
//     if (!snap.shouldAdjust) return;
//     const newScrollHeight = el.scrollHeight;
//     const delta = newScrollHeight - snap.prevScrollHeight;
//     el.scrollTop = snap.prevScrollTop + delta;
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [insights]);

//   useEffect(() => {
//     const el = scrollRef.current;
//     if (!el) return;
//     const onScroll = () => {
//       if (el.scrollTop <= 100) {
//         setNewInsightsCount(null);
//         return;
//       }
//     };
//     el.addEventListener('scroll', onScroll, { passive: true });
//     return () => {
//       el.removeEventListener('scroll', onScroll);
//     };
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [scrollRef]);

//   return (
//     <div className="relative grid grid-cols-1 gap-4 px-4 py-4">
//       {insights?.map((item) => (
//         <FeedInsightsItem
//           key={item.id}
//           item={item}
//           language={language}
//           onClick={handleClick}
//           className="cursor-pointer"
//         />
//       ))}
//       {(isLoading || !insights) && <FeedInsightsSkeleton />}
//       {!isFetching && !isLoading && insightsCursor && (
//         <div ref={observerTarget} className="relative bottom-200" />
//       )}
//       {insights?.length === 0 && (
//         <p className="py-10 text-center text-sm text-muted-foreground">
//           {t.sideBar.feed.noInsights}
//         </p>
//       )}
//     </div>
//   );
// });

// interface FeedInsightsItemProps {
//   item: ClientSocial;
//   language: Language;
//   onClick: (social: ClientSocial) => void;
//   className?: string;
// }

// const FeedInsightsItem = ({
//   item,
//   language,
//   onClick,
//   className,
// }: FeedInsightsItemProps) => {
//   const { t } = useRootLoaderData();
//   const title = useMemo(() => {
//     if (language === 'en') return item.titleEn || item.title;
//     if (language === 'ko') return item.titleKo || item.title;
//     if (language === 'ja') return item.titleJa || item.title;
//     return item.title;
//   }, [language, item]);

//   const categoryEmoji = useMemo(() => {
//     if (!item.categories || item.categories.length === 0) return <span />;
//     const emojiClassName = 'text-lg';
//     switch (item.categories[0]) {
//       case 'MarketMovement':
//         return <span className={emojiClassName}>⚡</span>;
//       case 'TechnicalAnalysis':
//         return <span className={emojiClassName}>📊</span>;
//       case 'VolumeAndFlow':
//         return <span className={emojiClassName}>🐳</span>;
//       case 'NewsImpact':
//         return <span className={emojiClassName}>📢</span>;
//       case 'UpcomingCatalysts':
//         return <span className={emojiClassName}>📅</span>;
//       case 'RiskAssessment':
//         return <span className={emojiClassName}>⚠️</span>;
//       case 'OpportunitySnapshot':
//         return <span className={emojiClassName}>🚀</span>;
//       case 'MixedSignals':
//         return <span className={emojiClassName}>⚖️</span>;
//       case 'SentimentAnalysis':
//         return <span className={emojiClassName}>📣</span>;
//       case 'MacroOutlook':
//         return <span className={emojiClassName}>🌍</span>;
//       default:
//         return <span />;
//     }
//   }, [item.categories]);

//   const categoryVariant = useMemo(() => {
//     if (!item.categories || item.categories.length === 0) return 'outline';
//     switch (item.categories[0]) {
//       case 'MarketMovement':
//         return 'info';
//       case 'TechnicalAnalysis':
//         return 'secondary';
//       case 'VolumeAndFlow':
//         return 'info';
//       case 'NewsImpact':
//         return 'warning';
//       case 'UpcomingCatalysts':
//         return 'secondary';
//       case 'RiskAssessment':
//         return 'danger';
//       case 'OpportunitySnapshot':
//         return 'success';
//       case 'MixedSignals':
//         return 'outline';
//       case 'SentimentAnalysis':
//         return 'info';
//       case 'MacroOutlook':
//         return 'secondary';
//       default:
//         return 'outline';
//     }
//   }, [item.categories]);

//   return (
//     <Button
//       variant="outline"
//       onClick={() => onClick(item)}
//       className={cn(
//         'flex h-39.5 w-full flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-background px-5 py-6 hover:bg-accent/40',
//         className,
//       )}
//     >
//       <div className="w-full">
//         <div className="flex items-center justify-between gap-2">
//           <div className="flex items-center gap-2">
//             {categoryEmoji}
//             {item.categories[0] && (
//               <Badge variant={categoryVariant}>
//                 {t.researchCategories[item.categories[0]]}
//               </Badge>
//             )}
//           </div>
//           <p className="text-[12px] leading-3 text-muted-foreground">
//             {getTimeAgo(item.publishedAt, language)}
//           </p>
//         </div>
//       </div>
//       <h6 className="line-clamp-3 text-left text-base font-medium whitespace-normal">
//         {title}
//       </h6>
//     </Button>
//   );
// };

// const FeedInsightsSkeleton = () => {
//   return (
//     <div className="flex h-39.5 w-70 shrink-0 flex-col items-start justify-start gap-2 overflow-hidden rounded-xl bg-accent/40 px-5 py-6 xl:w-80 @2xl:w-90">
//       <div className="w-full">
//         <div className="flex items-center justify-between gap-2">
//           <div className="flex items-center gap-2">
//             <Skeleton className="h-5 w-20 rounded-md" />
//           </div>
//         </div>
//       </div>
//       <Skeleton className="mt-2 h-6 w-full rounded-md bg-muted/70" />
//       <Skeleton className="h-6 w-full rounded-md bg-muted/70" />
//       <Skeleton className="h-6 w-3/4 rounded-md bg-muted/70" />
//     </div>
//   );
// };
