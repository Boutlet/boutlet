// import { useState } from 'react';

// import { Avatar } from '~/components/ui/avatar';
// import { Button } from '~/components/ui/button';
// import { Sheet, SheetTrigger } from '~/components/ui/sheet';
// import { SvgRenderer } from '~/components/ui/svg-renderer';
// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import { cn } from '~/lib/utils';
// import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';
// import { useFeedStore } from '~/stores/use-feed-store';

// import FilterSheetContent from './components/filter-sheet-content';

// export default function FeedCryptoFilter() {
//   const { t } = useRootLoaderData();
//   const { feedAssets, handleFeedAssetsChange } = useFeedStore();
//   const [isOpen, setIsOpen] = useState(false);
//   const applyAssets = (crypto: CryptoAsset[]) => {
//     handleFeedAssetsChange(crypto);
//   };

//   return (
//     <Sheet open={isOpen} onOpenChange={setIsOpen}>
//       <div className="flex flex-1 flex-col items-start @4xl:flex-row @4xl:gap-3">
//         <div className="flex w-full justify-between gap-4 @4xl:w-auto">
//           {/* Sheet 오픈 버튼 */}
//           <SheetTrigger
//             render={(props) => (
//               <Button
//                 variant="ghost"
//                 className="flex items-center gap-1.5 px-3 text-foreground/80"
//                 {...props}
//               >
//                 {feedAssets?.length > 0 && (
//                   <div className="flex items-center gap-0.5">
//                     <div className="isolate inline-flex -space-x-2.75 t:-space-x-[9.5px]">
//                       {Array.from({ length: Math.min(3, feedAssets.length) }).map(
//                         (_, i) => (
//                           <div
//                             key={i}
//                             className={cn('relative flex items-center object-contain')}
//                             style={{ zIndex: feedAssets.length - i }}
//                           >
//                             {feedAssets[i].asset.avatarSvg ? (
//                               <SvgRenderer
//                                 svg={feedAssets[i].asset.avatarSvg}
//                                 className="size-4 shrink-0 overflow-hidden rounded-full [&>svg]:h-full! [&>svg]:w-full!"
//                               />
//                             ) : (
//                               <Avatar
//                                 src={feedAssets[i].asset.avatar.medium}
//                                 fallback={feedAssets[i].asset.symbol.substring(0, 2)}
//                                 className="size-4! shrink-0"
//                               />
//                             )}
//                           </div>
//                         ),
//                       )}
//                     </div>
//                     {feedAssets?.length > 3 && (
//                       <span className="text-[11px] leading-2.75 tracking-tight text-foreground/50 select-none">
//                         +{feedAssets.length - 3}
//                       </span>
//                     )}
//                   </div>
//                 )}
//                 <span className="tracking-tight">{t.sideBar.feed.filter}</span>
//               </Button>
//             )}
//           />
//         </div>
//       </div>

//       <FilterSheetContent
//         open={isOpen}
//         onOpenChange={setIsOpen}
//         feedAssets={feedAssets ?? []}
//         applyAssets={applyAssets}
//       />
//     </Sheet>
//   );
// }
