// /* eslint-disable jsx-a11y/no-static-element-interactions */
// /* eslint-disable jsx-a11y/click-events-have-key-events */
// import { XIcon } from 'lucide-react';
// import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';

// import { AssetType, OrderBy } from '~/common/constants';
// import type { ClientSocial, ClientTicker } from '~/common/types/client-data.types';
// import BlockView from '~/components/block-view/block-view';
// import GlobalCryptoItem from '~/components/global/global-crypto-item';
// import GlobalStableItem from '~/components/global/global-stable-item';
// import Ai from '~/components/svg/ai-sparkle.svg?react';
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

// export default memo(function FeedArticle({ social, ref, className }: Props) {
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

//   // eslint-disable-next-line react-hooks/preserve-manual-memoization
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
//     if ((language as string) === (social.lang as string)) return social.title;
//     if (language === 'en') return social.titleEn || social.title;
//     if (language === 'ko') return social.titleKo || social.title;
//     if (language === 'ja') return social.titleJa || social.title;
//     return social.title;
//   }, [language, social]);
//   const summary = useMemo(() => {
//     if ((language as string) === (social.lang as string)) return social.ref.summary;
//     if (language === 'en') return social.ref.summaryEn || social.ref.summary;
//     if (language === 'ko') return social.ref.summaryKo || social.ref.summary;
//     if (language === 'ja') return social.ref.summaryJa || social.ref.summary;
//     return social.ref.summary;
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

//   return (
//     <article className={className} ref={ref}>
//       {social.title && (
//         <h1 className="mb-4 text-3xl font-extrabold tracking-tight">
//           {title}
//           {social.title !== title && (
//             <Badge variant="outline" className="relative bottom-1 ml-2 px-1.5 py-1">
//               {t.sideBar.feed.articles.translated}
//             </Badge>
//           )}
//         </h1>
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

//       <section className="mt-10 space-y-3.5 rounded-xl border bg-accent/80 px-4 py-5 t:mt-14 dark:bg-accent/60">
//         <h6 className="mb-2.5 flex items-center gap-1.5 text-[13px] font-medium tracking-tight text-muted-foreground/80">
//           <Ai className="size-3 text-foreground/60" />
//           <span className="pt-px">{t.assistant.aiSummary}</span>
//         </h6>
//         {summary.split(language === 'ja' ? '。' : '. ').map((t, i) => (
//           <p key={i}>
//             {t +
//               (i < summary.split(language === 'ja' ? '。' : '. ').length - 1
//                 ? language === 'ja'
//                   ? '。'
//                   : '.'
//                 : '')}
//           </p>
//         ))}
//       </section>

//       <section className="mt-10 line-clamp-5 space-y-4 mask-[linear-gradient(to_bottom,black,black_35%,transparent)] t:mt-14">
//         {social.title && social.title !== title && (
//           <h1 className="mb-5 text-xl font-extrabold tracking-tight">{social.title}</h1>
//         )}
//         {blocks.map((b, idx) => (
//           <div key={idx} className="text-sm text-foreground/80 select-none">
//             <BlockView key={idx} block={b} onFullscreen={handleImageClick} />
//           </div>
//         ))}
//       </section>

//       {social.externalPost && (
//         <div className="mt-4 text-center">
//           <a href={social.externalPost.link} target="_blank" rel="noreferrer noopener">
//             <Button variant="outline" size="sm" className="cursor-pointer">
//               {language === 'en'
//                 ? `Read more ${social.provider.name}`
//                 : language === 'ko'
//                   ? `${social.provider.nameKo}에서 원문 보기`
//                   : `${social.provider.nameJa}で見る`}
//             </Button>
//           </a>
//         </div>
//       )}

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
