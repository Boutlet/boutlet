// import { memo, useMemo, useState } from 'react';
// import { flushSync } from 'react-dom';

// import type { Language } from '~/common/config';
// import { OrderBy, SocialType } from '~/common/constants';
// import type { ClientSocial } from '~/common/types/client-data.types';
// import Ai from '~/components/svg/ai-sparkle.svg?react';
// import { Avatar } from '~/components/ui/avatar';
// import { Button } from '~/components/ui/button';
// import LazyImage from '~/components/ui/lazy-image';
// import {
//   PreviewCard,
//   PreviewCardContent,
//   PreviewCardTrigger,
// } from '~/components/ui/preview-card';
// import { Skeleton } from '~/components/ui/skeleton';
// import { SvgRenderer } from '~/components/ui/svg-renderer';
// import useEasyFetcher from '~/hooks/use-easy-fetcher';
// import type { FeedType } from '~/hooks/use-feed/types/feed.types';
// import { useLanguage } from '~/hooks/use-language';
// import useObserver from '~/hooks/use-observer';
// import useQueries from '~/hooks/use-queries';
// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import { getTimeAgo } from '~/lib/date';
// import { bts, cn, formatQuery } from '~/lib/utils';
// import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';
// import type { loader as socialListLoader } from '~/routes/apis/socials/social-list';

// interface FeedNewsProps {
//   feed: FeedType;
//   scrollRef: React.RefObject<HTMLDivElement>;
// }

// export default memo(function FeedNews({ feed, scrollRef }: FeedNewsProps) {
//   const { t } = useRootLoaderData();
//   const [language] = useLanguage();
//   const [, setQueries] = useQueries<{
//     feed?: string;
//   }>();

//   // 뉴스 클릭
//   const { feedTab, news, addNews, newsCursor, setNewsCursor, setListScroll, feedAssets } =
//     feed;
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
//       if ('error' in data) {
//         console.error(data.error.message);
//         setIsLoading(false);
//         return;
//       }
//       if (data.items?.length > 0) {
//         addNews(data.items as ClientSocial[]);
//         setNewsCursor(data.cursor || null);
//       } else {
//         setNewsCursor(null);
//       }
//       setIsLoading(false);
//     },
//   );
//   const { observerTarget } = useObserver(
//     news ?? [],
//     () => {
//       if (isLoading) return;
//       setIsLoading(true);
//       const query = formatQuery({
//         orderBy: OrderBy.DESC,
//         types: [SocialType.NEWS],
//         lang: language,
//         limit: 20,
//         cursor: newsCursor,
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

//   return (
//     <div className="grid grid-cols-1 gap-4 px-4 py-4">
//       {news?.map((item) => (
//         <FeedNewsItem
//           key={item.id}
//           item={item}
//           language={language}
//           onClick={handleClick}
//           className="cursor-pointer"
//         />
//       ))}
//       {(isLoading || !news) && <FeedNewsSkeleton />}
//       {!isFetching && !isLoading && newsCursor && (
//         <div ref={observerTarget} className="relative bottom-200" />
//       )}
//       {news?.length === 0 && (
//         <p className="py-10 text-center text-sm text-muted-foreground">
//           {t.sideBar.feed.noNews}
//         </p>
//       )}
//     </div>
//   );
// });

// interface FeedNewsItemProps {
//   item: ClientSocial;
//   language: Language;
//   onClick: (social: ClientSocial) => void;
//   className?: string;
// }

// const FeedNewsItem = ({ item, language, onClick, className }: FeedNewsItemProps) => {
//   const { t } = useRootLoaderData();
//   const relatedAssetStats = useMemo(() => {
//     const map = new Map<string, CryptoAsset>();
//     item.ref?.assetStats?.forEach((ras) => {
//       if (!map.has(ras.asset.symbol)) {
//         map.set(ras.asset.symbol, ras as CryptoAsset);
//       }
//     });
//     return Array.from(map.values());
//   }, [item.ref?.assetStats]);
//   const title = useMemo(() => {
//     if ((language as string) === (item.lang as string)) return item.title;
//     if (language === 'en') return item.titleEn || item.title;
//     if (language === 'ko') return item.titleKo || item.title;
//     if (language === 'ja') return item.titleJa || item.title;
//     return item.title;
//   }, [language, item]);
//   const summary = useMemo(() => {
//     if ((language as string) === (item.lang as string)) return item.ref?.summary;
//     if (language === 'en') return item.ref?.summaryEn || item.ref?.summary;
//     if (language === 'ko') return item.ref?.summaryKo || item.ref?.summary;
//     if (language === 'ja') return item.ref?.summaryJa || item.ref?.summary;
//     return item.ref?.summary;
//   }, [language, item]);

//   return (
//     <Button
//       variant="outline"
//       onClick={() => onClick(item)}
//       className={cn(
//         'flex h-full w-full flex-row items-center gap-3 rounded-xl bg-background hover:bg-accent/70',
//         'gap-1.5 py-4 pr-3.5 pl-2.5 @sm:gap-2.5 @sm:py-5 @sm:pr-4 @sm:pl-3 @lg:gap-3 @2xl:py-5.5 @2xl:pr-7 @2xl:pl-6 @3xl:gap-3.5 @3xl:py-6.5 @3xl:pr-8 @3xl:pl-7',
//         className,
//       )}
//     >
//       {item.thumbnail ? (
//         <div
//           className={cn(
//             'shrink-0 overflow-hidden rounded-md',
//             'h-12 w-12 @sm:h-13 @sm:w-13 @xl:h-14 @xl:w-14 @2xl:h-15 @2xl:w-15',
//           )}
//         >
//           <PreviewCard>
//             <PreviewCardTrigger delay={200} closeDelay={0}>
//               <LazyImage src={item.thumbnail.smallUrl ?? item.thumbnail.originalUrl} />
//             </PreviewCardTrigger>
//             <PreviewCardContent className="w-80 overflow-hidden bg-background object-contain p-0">
//               <LazyImage
//                 src={item.thumbnail.smallUrl ?? item.thumbnail.originalUrl}
//                 className="aspect-auto h-auto max-w-full object-contain object-center select-none"
//               />
//             </PreviewCardContent>
//           </PreviewCard>
//         </div>
//       ) : relatedAssetStats.length > 0 ? (
//         <div
//           className={cn(
//             'flex shrink-0 items-center justify-center overflow-hidden',
//             'h-12 w-12 @sm:h-13 @sm:w-13 @xl:h-14 @xl:w-14 @2xl:h-15 @2xl:w-15',
//           )}
//         >
//           <FeedAvatars cryptos={relatedAssetStats as CryptoAsset[]} />
//         </div>
//       ) : null}
//       <div
//         className={cn(
//           'flex shrink grow flex-col justify-center overflow-hidden pl-1',
//           'gap-2 d:h-12 @sm:gap-3 d:@sm:h-13 d:@xl:h-14 d:@2xl:h-15',
//         )}
//       >
//         <div className="flex items-center justify-between gap-1 @2xl:gap-2">
//           <p
//             className={cn(
//               'truncate overflow-hidden font-medium whitespace-nowrap',
//               'text-[16px] leading-5 d:leading-4 @sm:text-[17px] @sm:leading-4.25 @2xl:text-[18px] @2xl:leading-4.5 @3xl:text-[19px] @3xl:leading-4.75',
//             )}
//           >
//             {title}
//           </p>
//           <p
//             className={cn(
//               'text-muted-foreground',
//               'text-[12px] leading-3 text-muted-foreground @xl:text-[13px] @xl:leading-3.25 @2xl:text-[14px] @2xl:leading-3.5',
//             )}
//           >
//             {getTimeAgo(item.publishedAt, language)}
//           </p>
//         </div>

//         <div className="flex items-center gap-2">
//           <PreviewCard>
//             <PreviewCardTrigger
//               delay={200}
//               closeDelay={0}
//               render={(props) => (
//                 <div
//                   className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5"
//                   {...props}
//                 >
//                   <Ai className="mt-1 size-3 text-foreground/60 d:mt-0" />
//                   <p className="line-clamp-2 flex-1 truncate pt-0.5 text-[11px] leading-4 font-normal whitespace-normal text-foreground/80 d:line-clamp-1 d:text-[13px] d:leading-3.25">
//                     {summary}
//                   </p>
//                 </div>
//               )}
//             />
//             <PreviewCardContent className="w-80 bg-background p-5">
//               <h6 className="mb-2 flex items-center gap-1.25 text-xs font-normal text-muted-foreground">
//                 <Ai className="size-3 text-foreground/60" />
//                 <span className="pt-px">{t.assistant.aiSummary}</span>
//               </h6>
//               <p className="text-accent-foreground">{summary}</p>
//             </PreviewCardContent>
//           </PreviewCard>
//         </div>
//       </div>
//     </Button>
//   );
// };

// interface Props {
//   cryptos: CryptoAsset[];
// }

// const FeedAvatars = ({ cryptos }: Props) => {
//   return (
//     <div className="isolate inline-flex -space-x-2.75 t:-space-x-[9.5px]">
//       {cryptos.slice(0, 4).map((crypto, i) => (
//         <div
//           key={i}
//           className={cn('relative rounded-full object-contain')}
//           style={{ zIndex: 4 - i }}
//         >
//           {crypto.asset.avatarSvg ? (
//             <SvgRenderer
//               svg={crypto.asset.avatarSvg}
//               className={cn(
//                 'overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!',
//                 {
//                   'size-9 @sm:size-10 @xl:size-10.5 @2xl:size-11.5': cryptos.length === 1,
//                 },
//                 { 'size-6 @sm:size-7 @xl:size-8 @2xl:size-8.5': cryptos.length === 2 },
//                 { 'size-5 @sm:size-5.5 @xl:size-6 @2xl:size-6.5': cryptos.length === 3 },
//                 { 'size-4 @sm:size-4.5 @xl:size-5 @2xl:size-5.5': cryptos.length >= 4 },
//               )}
//             />
//           ) : (
//             <Avatar
//               src={crypto.asset.avatar.medium}
//               fallback={crypto.asset.symbol.substring(0, 2)}
//               className={cn(
//                 {
//                   'size-9! @sm:size-10! @xl:size-10.5! @2xl:size-11.5!':
//                     cryptos.length === 1,
//                 },
//                 {
//                   'size-6! @sm:size-7! @xl:size-8! @2xl:size-8.5!': cryptos.length === 2,
//                 },
//                 {
//                   'size-5! @sm:size-5.5! @xl:size-6! @2xl:size-6.5!':
//                     cryptos.length === 3,
//                 },
//                 {
//                   'size-4! @sm:size-4.5! @xl:size-5! @2xl:size-5.5!': cryptos.length >= 4,
//                 },
//               )}
//             />
//           )}
//         </div>
//       ))}
//     </div>
//   );
// };

// const FeedNewsSkeleton = ({ className }: { className?: string }) => {
//   return (
//     <article
//       className={cn(
//         'flex h-full w-full flex-row items-center gap-3 rounded-xl border bg-background',
//         'gap-1.5 py-4 pr-3.5 pl-2.5 @sm:gap-2.5 @sm:py-5 @sm:pr-4 @sm:pl-3 @lg:gap-3 @2xl:py-5.5 @2xl:pr-7 @2xl:pl-6 @3xl:gap-3.5 @3xl:py-6.5 @3xl:pr-8 @3xl:pl-7',
//         className,
//       )}
//     >
//       <Skeleton
//         className={cn(
//           'flex shrink-0 items-center justify-center overflow-hidden rounded-full',
//           'h-12 w-12 @sm:h-13 @sm:w-13 @xl:h-14 @xl:w-14 @2xl:h-15 @2xl:w-15',
//         )}
//       />
//       <div className="shrink grow space-y-1.5 overflow-hidden pl-1 d:space-y-2.5">
//         <div className="flex items-center justify-between gap-2">
//           <Skeleton className="h-3.75 w-3/5" />
//         </div>

//         <div className="flex items-center gap-2">
//           <Skeleton className="h-3 w-1/4" />
//         </div>
//       </div>
//     </article>
//   );
// };
