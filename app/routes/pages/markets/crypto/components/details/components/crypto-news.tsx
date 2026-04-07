// import { memo, useMemo } from 'react';
// import { flushSync } from 'react-dom';

// import type { Language } from '~/common/config';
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
// import { SvgRenderer } from '~/components/ui/svg-renderer';
// import { useLanguage } from '~/hooks/use-language';
// import useQueries from '~/hooks/use-queries';
// import { getTimeAgo } from '~/lib/date';
// import { bts, cn, interpolate } from '~/lib/utils';
// import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';
// import { FeedTab, useFeedStore } from '~/stores/use-feed-store';
// import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

// import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

// interface CryptoNewsProps {
//   crypto: CryptoAsset;
//   news: ClientSocial[];
// }

// export default memo(function CryptoNews({ crypto, news }: CryptoNewsProps) {
//   const { t } = useCryptoLoaderData();
//   const [language] = useLanguage();
//   const [_, setQueries] = useQueries<{
//     feed?: string;
//   }>();
//   const { tab, handleTabChange } = useSideBarStore();
//   const {
//     feedTab,
//     social,
//     scrollRef,
//     setListScroll,
//     handleFeedTabChange,
//     handleFeedAssetsChange,
//   } = useFeedStore();
//   const handleClick = (target: ClientSocial) => {
//     flushSync(() => {
//       // 피드 리스트 보는 중이였다면 스크롤 위치 저장
//       if (tab === SideBarTab.FEED && feedTab === FeedTab.NEWS && !social) {
//         setListScroll(feedTab, scrollRef.current.scrollTop);
//       }
//       setQueries(() => {
//         const params = new URLSearchParams(window.location.search);
//         params.set('feed', bts(target._id));
//         return params;
//       });
//     });
//   };
//   const name =
//     language === 'ko'
//       ? crypto.asset.nameKo || crypto.asset.name
//       : language === 'ja'
//         ? crypto.asset.nameJa || crypto.asset.name
//         : crypto.asset.name;
//   const seeMoreRelatedNews = () => {
//     handleFeedAssetsChange([crypto]);
//     flushSync(() => {
//       setQueries(() => {
//         const params = new URLSearchParams(window.location.search);
//         params.delete('feed');
//         return params;
//       });
//       if (tab !== SideBarTab.FEED) {
//         handleTabChange(SideBarTab.FEED);
//       }
//       if (feedTab !== FeedTab.NEWS) {
//         handleFeedTabChange(FeedTab.NEWS);
//       }
//     });
//   };

//   return (
//     <div>
//       <h4 className="mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80">
//         <span className="mr-0.5">📰</span>
//         {t.relatedNews}
//       </h4>
//       <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3">
//         {news.slice(0, 6).map((item) => (
//           <CryptoNewsItem
//             key={item.id}
//             item={item}
//             language={language}
//             onClick={handleClick}
//             className="cursor-pointer"
//           />
//         ))}
//         {news.length === 0 && (
//           <p className="col-span-2 py-10 text-center text-sm text-muted-foreground">
//             {t.details.noArticles}
//           </p>
//         )}
//       </div>
//       {news.length > 0 && (
//         <div className="mt-6 flex items-center justify-center">
//           <Button
//             variant="outline"
//             className="cursor-pointer"
//             onClick={seeMoreRelatedNews}
//           >
//             {interpolate(t.seeMoreRelatedNews, { name })}
//           </Button>
//         </div>
//       )}
//     </div>
//   );
// });

// interface CryptoNewsItemProps {
//   item: ClientSocial;
//   language: Language;
//   onClick: (social: ClientSocial) => void;
//   className?: string;
// }

// const CryptoNewsItem = ({ item, language, onClick, className }: CryptoNewsItemProps) => {
//   const { t } = useCryptoLoaderData();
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
//         'flex h-full w-full flex-row items-center gap-2 rounded-xl py-4 pr-3 pl-2 hover:bg-accent/60 d:py-5 d:pr-4 d:pl-3 @5xl:py-6 @5xl:pr-5 @5xl:pl-4',
//         className,
//       )}
//     >
//       {item.thumbnail ? (
//         <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md d:h-11 d:w-11">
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
//         <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden d:h-11 d:w-11">
//           <CryptoAvatars cryptos={relatedAssetStats as CryptoAsset[]} />
//         </div>
//       ) : null}
//       <div className="shrink grow space-y-1.5 overflow-hidden pl-1 d:space-y-2.5">
//         <div className="flex items-center justify-between gap-2">
//           <p className="truncate overflow-hidden text-[15px] leading-3.75 font-medium whitespace-nowrap">
//             {title}
//           </p>
//           <p className="text-[12px] leading-3 text-muted-foreground">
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
//                   <p className="line-clamp-2 flex-1 truncate pt-0.5 text-[11px] leading-3.75 font-normal whitespace-normal text-foreground/80 d:line-clamp-1 d:text-[12px] d:leading-3">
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

// const CryptoAvatars = ({ cryptos }: Props) => {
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
//                 { 'size-8.5': cryptos.length === 1 },
//                 { 'size-6': cryptos.length === 2 },
//                 { 'size-5': cryptos.length === 3 },
//                 { 'size-4': cryptos.length >= 4 },
//               )}
//             />
//           ) : (
//             <Avatar
//               src={crypto.asset.avatar.medium}
//               fallback={crypto.asset.symbol.substring(0, 2)}
//               className={cn(
//                 { 'size-8.5!': cryptos.length === 1 },
//                 { 'size-6!': cryptos.length === 2 },
//                 { 'size-5!': cryptos.length === 3 },
//                 { 'size-4!': cryptos.length >= 4 },
//               )}
//             />
//           )}
//         </div>
//       ))}
//     </div>
//   );
// };
