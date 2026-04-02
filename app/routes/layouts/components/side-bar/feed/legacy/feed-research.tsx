// /* eslint-disable jsx-a11y/no-static-element-interactions */
// /* eslint-disable jsx-a11y/click-events-have-key-events */
// import { XIcon } from 'lucide-react';
// import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';

// import { AssetType, OrderBy } from '~/common/constants';
// import type { ClientSocial, ClientTicker } from '~/common/types/client-data.types';
// import BlockView from '~/components/block-view/block-view';
// import GlobalCryptoItem from '~/components/global/global-crypto-item';
// import GlobalStableItem from '~/components/global/global-stable-item';
// import { Avatar } from '~/components/ui/avatar';
// import { Badge } from '~/components/ui/badge';
// import { Button } from '~/components/ui/button';
// import { Dialog, DialogContent } from '~/components/ui/dialog';
// import LazyImage from '~/components/ui/lazy-image';
// import {
//   PreviewCard,
//   PreviewCardContent,
//   PreviewCardTrigger,
// } from '~/components/ui/preview-card';
// import { SvgRenderer } from '~/components/ui/svg-renderer';
// import { useCurrency } from '~/hooks/use-currency';
// import { useLanguage } from '~/hooks/use-language';
// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import type { ContentBlock } from '~/lib/social-note/types/social-block';
// import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';
// import { useFeedStore } from '~/stores/use-feed-store';

// interface Props {
//   social: ClientSocial;
//   ref?: React.Ref<HTMLDivElement>;
//   className?: string;
// }

// export default memo(function FeedResearch({ social, ref, className }: Props) {
//   const { t, globalInit } = useRootLoaderData();
//   const [language] = useLanguage();
//   const [currency] = useCurrency();

//   const [stableTickers, setStableTickers] = useState<ClientTicker[]>([]);
//   useEffect(() => {
//     if (!globalInit) return;
//     globalInit.stableTickers.then((data) => {
//       if (data.items && data.items.length > 0) {
//         setStableTickers(data.items);
//       }
//     });
//   }, [globalInit]);

//   const relatedAssetStats = useMemo(() => {
//     const map = new Map<string, CryptoAsset>();
//     social.ref?.assetStats?.forEach((ras) => {
//       if (!map.has(ras.asset.symbol)) {
//         map.set(ras.asset.symbol, ras as CryptoAsset);
//       }
//     });
//     return Array.from(map.values());
//   }, [social.ref?.assetStats]);
//   const title = useMemo(() => {
//     if (language === 'en') return social.titleEn || social.title;
//     if (language === 'ko') return social.titleKo || social.title;
//     if (language === 'ja') return social.titleJa || social.title;
//     return social.title;
//   }, [language, social]);

//   // 본문 블록
//   const blocks = (social.structure.blocks ?? []) as ContentBlock[];

//   // 관련코인 프리뷰 토글
//   const [relatedCoins, setRelatedCoins] = useState(false);

//   // 이미지 풀스크린
//   const { fullscreen, handleFullscreenChange } = useFeedStore();
//   const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
//   const handleImageClick = useCallback(
//     (url: string) => {
//       setFullscreenSrc(url);
//       handleFullscreenChange(true);
//     },
//     [handleFullscreenChange],
//   );

//   const categoryEmoji = useMemo(() => {
//     if (!social.categories || social.categories.length === 0) return <span />;
//     const emojiClassName = 'text-lg';
//     switch (social.categories[0]) {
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
//   }, [social.categories]);

//   const categoryVariant = useMemo(() => {
//     if (!social.categories || social.categories.length === 0) return 'outline';
//     switch (social.categories[0]) {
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
//   }, [social.categories]);

//   return (
//     <article className={className} ref={ref}>
//       <div className="mb-4 flex items-center gap-2">
//         {categoryEmoji}
//         {social.categories[0] && (
//           <Badge variant={categoryVariant}>
//             {t.researchCategories[social.categories[0]]}
//           </Badge>
//         )}
//       </div>

//       {social.title && (
//         <h1 className="mb-4 text-3xl font-extrabold tracking-tight">{title}</h1>
//       )}

//       <div className="mt-4 flex items-start justify-between gap-2 text-sm text-muted-foreground t:items-center">
//         {social.publishedAt && (
//           <time
//             dateTime={new Date(social.publishedAt).toISOString()}
//             className="tracking-tight @lg:tracking-normal"
//           >
//             {new Date(social.publishedAt).toLocaleString()}
//           </time>
//         )}

//         <div className="flex flex-col-reverse items-end gap-2 t:flex-row t:items-center t:gap-3">
//           {relatedAssetStats.length > 0 && (
//             <PreviewCard open={relatedCoins} onOpenChange={setRelatedCoins}>
//               <PreviewCardTrigger
//                 delay={50}
//                 closeDelay={0}
//                 onClick={() => setRelatedCoins(!relatedCoins)}
//                 render={(props) => (
//                   <div className="flex items-center gap-1.25 p-1" {...props}>
//                     {relatedAssetStats
//                       .slice(0, 5)
//                       .map((as, i) =>
//                         as.asset.avatarSvg ? (
//                           <SvgRenderer
//                             key={i}
//                             svg={as.asset.avatarSvg}
//                             className="size-5.5 overflow-hidden rounded-full"
//                           />
//                         ) : (
//                           <Avatar
//                             key={i}
//                             src={as.asset.avatar.small}
//                             fallback={as.asset.symbol.substring(0, 2)}
//                             className="size-5.5!"
//                           />
//                         ),
//                       )}
//                     {relatedAssetStats.length > 5 && (
//                       <span
//                         className="ml-px text-[12px] leading-3 tracking-tighter text-foreground/80 select-none"
//                         {...props}
//                       >
//                         +{relatedAssetStats.length - 5}
//                       </span>
//                     )}
//                   </div>
//                 )}
//               />
//               <PreviewCardContent>
//                 <h6 className="mb-2 flex items-center gap-1.25 text-xs font-normal text-muted-foreground">
//                   <span className="">{t.sideBar.feed.articles.relatedAssets}</span>
//                 </h6>
//                 <div className="grid max-h-71.25 grid-cols-1 gap-4 overflow-y-auto t:max-h-110">
//                   {relatedAssetStats.map((ras, i) =>
//                     ras.asset.types.includes(AssetType.STABLE) ? (
//                       <GlobalStableItem
//                         key={i}
//                         crypto={ras}
//                         ticker={stableTickers.find(
//                           (t) => t.base === ras.asset.symbol && t.quote === currency,
//                         )}
//                         orderBy={OrderBy.VOLUME}
//                       />
//                     ) : (
//                       <GlobalCryptoItem key={i} crypto={ras} orderBy={OrderBy.VOLUME} />
//                     ),
//                   )}
//                 </div>
//               </PreviewCardContent>
//             </PreviewCard>
//           )}
//         </div>
//       </div>

//       <section className="mt-10 space-y-4 t:mt-14">
//         {blocks.map((b, idx) => (
//           <div key={idx} className="text-[15px] leading-normal text-foreground/80">
//             <BlockView key={idx} block={b} onFullscreen={handleImageClick} />
//           </div>
//         ))}
//       </section>

//       {/* 이미지 풀스크린 */}
//       <Dialog open={fullscreen} onOpenChange={handleFullscreenChange}>
//         <DialogContent className="fixed top-0! left-0! translate-0! border-none! duration-75">
//           <div
//             role="button"
//             tabIndex={0}
//             onKeyDown={(e) => {
//               if (e.key === 'Escape') {
//                 e.stopPropagation();
//                 handleFullscreenChange(false);
//               }
//             }}
//             className="fixed inset-0 z-200 flex h-dvh w-dvw items-center justify-center bg-black/90"
//             onClick={() => {
//               handleFullscreenChange(false);
//             }}
//           >
//             <Button
//               className="absolute top-4 right-4 text-muted-foreground hover:bg-muted-foreground/60"
//               variant="ghost"
//               size="icon-lg"
//             >
//               <XIcon />
//               <span className="sr-only">Close</span>
//             </Button>
//             <div className="" onClick={(e) => e.stopPropagation()}>
//               <LazyImage
//                 src={fullscreenSrc}
//                 alt="fullscreen"
//                 className="aspect-auto h-auto max-w-full object-contain object-center select-none d:max-w-[90vw]"
//               />
//             </div>
//           </div>
//         </DialogContent>
//       </Dialog>
//     </article>
//   );
// });
