// /* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
// /* eslint-disable jsx-a11y/click-events-have-key-events */
// import {
//   memo,
//   useCallback,
//   useEffect,
//   useLayoutEffect,
//   useMemo,
//   useRef,
//   useState,
// } from 'react';
// import { flushSync } from 'react-dom';

// import type { Language } from '~/common/config';
// import { OrderBy, SocialType } from '~/common/constants';
// import type {
//   ClientPaywallContent,
//   ClientSocial,
// } from '~/common/types/client-data.types';
// import BlockView from '~/components/block-view/block-view';
// import {
//   findSecondMediaIndex,
//   flattenBlocksForFeedClamp,
// } from '~/components/block-view/utils/blocks-clamp';
// import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
// import { Button } from '~/components/ui/button';
// import { Skeleton } from '~/components/ui/skeleton';
// import useEasyFetcher from '~/hooks/use-easy-fetcher';
// import type { FeedType } from '~/hooks/use-feed/types/feed.types';
// import { useLanguage } from '~/hooks/use-language';
// import { useDesktopQuery } from '~/hooks/use-media-query';
// import useObserver from '~/hooks/use-observer';
// import useQueries from '~/hooks/use-queries';
// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import { useX402Payment } from '~/hooks/use-web3/use-x402-payment';
// import { getTimeAgo } from '~/lib/date';
// import type {
//   PaywallContentsByKey,
//   PaywallPreviewsByKey,
//   SocialBlock,
//   SocialPaywallContent,
// } from '~/lib/social-note/types/social-block';
// import { bts, cn, fetchJson, formatQuery } from '~/lib/utils';
// import type { loader as socialListLoader } from '~/routes/apis/socials/social-list';

// import FeedCommentDialog from './feed-actions/components/feed-comment-dialog';
// import FeedCommentMobileDrawer from './feed-actions/components/feed-comment-mobile-drawer';
// import FeedMore from './feed-actions/components/feed-more';
// import FeedActions from './feed-actions/feed-actions';
// import FeedFullscreen from './feed-fullscreen';

// interface FeedPostsProps {
//   feed: FeedType;
//   scrollRef: React.RefObject<HTMLDivElement>;
// }

// export default memo(function FeedPosts({ feed, scrollRef }: FeedPostsProps) {
//   const { t } = useRootLoaderData();
//   const [language] = useLanguage();
//   const [, setQueries] = useQueries<{ feed?: string }>();

//   // 포스트 클릭
//   const {
//     feedTab,
//     posts,
//     addPosts,
//     postsCursor,
//     setPostsCursor,
//     setNewPostsCount,
//     paywallContentsByKey,
//     addPaywallContentsByKey,
//     addAllowedPaywallKey,
//     addAllowedPaywallKeys,
//     hasAllowedPaywallKey,
//     paywallPreviewsByKey,
//     addPaywallPreviewsByKey,
//     setListScroll,
//     pendingAdjust,
//     setPendingAdjust,
//     fullscreen,
//     handleFullscreenChange,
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

//   // 무한스크롤
//   const [isLoading, setIsLoading] = useState(false);
//   const { fetcher, isLoading: isFetching } = useEasyFetcher<typeof socialListLoader>(
//     (data) => {
//       if ('error' in data) return console.error(data.error.message);
//       if (data.items?.length > 0) {
//         addPosts(data.items as ClientSocial[]);
//         setPostsCursor(data.cursor || null);
//         if (data.paywallContents && data.paywallContents.length > 0) {
//           const keys: string[] = [];
//           addPaywallContentsByKey(
//             data.paywallContents.reduce((acc, pc) => {
//               acc[pc.key] = pc as SocialPaywallContent;
//               keys.push(pc.key);
//               return acc;
//             }, {} as PaywallContentsByKey),
//           );
//           addAllowedPaywallKeys(keys);
//         }
//         if (data.paywallContentPreviews && data.paywallContentPreviews.length > 0) {
//           addPaywallPreviewsByKey(
//             data.paywallContentPreviews.reduce((acc, pc) => {
//               acc[pc.key] = pc;
//               return acc;
//             }, {} as PaywallPreviewsByKey),
//           );
//         }
//       } else {
//         setPostsCursor(null);
//       }
//       setIsLoading(false);
//     },
//   );
//   const { observerTarget } = useObserver(
//     posts,
//     () => {
//       if (isLoading) return;
//       setIsLoading(true);
//       const query = formatQuery({
//         orderBy: OrderBy.DESC,
//         types: [SocialType.POST],
//         lang: language,
//         limit: 20,
//         cursor: postsCursor,
//       });
//       fetcher.load(`/api/socials?${query}`);
//     },
//     {
//       threshold: 1,
//       rootMargin: '50px',
//     },
//   );

//   // * 코멘트 다이얼로그
//   const [commentDialogOpen, setCommentDialogOpen] = useState(false);
//   const [selectedSocial, setSelectedSocial] = useState<ClientSocial | null>(null);
//   const [refreshSelectedSocial, setRefreshSelectedSocial] = useState<() => void>(
//     () => null,
//   );
//   const handleCommentOpen = (social: ClientSocial, refreshSocial: () => void) => {
//     refreshSocial();
//     setRefreshSelectedSocial(() => refreshSocial);
//     setSelectedSocial(social);
//     setCommentDialogOpen(true);
//   };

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
//   }, [posts]);

//   useEffect(() => {
//     const el = scrollRef.current;
//     if (!el) return;
//     const onScroll = () => {
//       if (el.scrollTop <= 100) {
//         setNewPostsCount(null);
//         return;
//       }
//     };
//     el.addEventListener('scroll', onScroll, { passive: true });
//     return () => {
//       el.removeEventListener('scroll', onScroll);
//     };
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [scrollRef]);

//   // 이미지 풀스크린
//   const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
//   const handleImageClick = useCallback(
//     (url: string) => {
//       setFullscreenSrc(url);
//       handleFullscreenChange(true);
//     },
//     [handleFullscreenChange],
//   );

//   const isDesktop = useDesktopQuery();

//   useEffect(() => {
//     // console.log('posts', posts.length, posts[posts.length - 1]);
//   }, [posts]);

//   return (
//     <div className="grid grid-cols-1 gap-4 py-4 t:px-4">
//       {isDesktop ? (
//         <FeedCommentDialog
//           open={commentDialogOpen}
//           onOpenChange={setCommentDialogOpen}
//           social={selectedSocial}
//           refreshSocial={refreshSelectedSocial}
//           onImageClick={handleImageClick}
//           paywallContentsByKey={paywallContentsByKey}
//           paywallPreviewsByKey={paywallPreviewsByKey}
//           hasPaywallAccess={hasAllowedPaywallKey}
//           addPaywallContentsByKey={addPaywallContentsByKey}
//           addAllowedPaywallKey={addAllowedPaywallKey}
//         />
//       ) : (
//         <FeedCommentMobileDrawer
//           open={commentDialogOpen}
//           onOpenChange={setCommentDialogOpen}
//           social={selectedSocial}
//           refreshSocial={refreshSelectedSocial}
//         />
//       )}
//       {posts.map((item) => (
//         <FeedPostItem
//           key={item.id}
//           item={item}
//           language={language}
//           onClick={handleClick}
//           onCommentClick={handleCommentOpen}
//           onImageClick={handleImageClick}
//           paywallContentsByKey={paywallContentsByKey}
//           hasPaywallAccess={hasAllowedPaywallKey}
//           addPaywallContentsByKey={addPaywallContentsByKey}
//           addAllowedPaywallKey={addAllowedPaywallKey}
//           paywallPreviewsByKey={paywallPreviewsByKey}
//           className="cursor-pointer"
//         />
//       ))}
//       {postsCursor && <FeedPostSkeleton />}
//       {!isFetching && !isLoading && postsCursor && (
//         <div ref={observerTarget} className="relative bottom-200" />
//       )}
//       {posts.length === 0 && (
//         <p className="py-10 text-center text-sm text-muted-foreground">
//           {t.sideBar.feed.noFeed}
//         </p>
//       )}

//       <FeedFullscreen
//         open={fullscreen}
//         onOpenChange={handleFullscreenChange}
//         src={fullscreenSrc || ''}
//       />
//     </div>
//   );
// });

// interface FeedPostItemProps {
//   item: ClientSocial;
//   language: Language;
//   onClick: (social: ClientSocial) => void;
//   onCommentClick: (social: ClientSocial, refreshSocial: () => void) => void;
//   onImageClick: (url: string) => void;
//   paywallContentsByKey?: PaywallContentsByKey;
//   addPaywallContentsByKey?: (value: PaywallContentsByKey) => void;
//   hasPaywallAccess?: (key: string) => boolean;
//   addAllowedPaywallKey?: (key: string) => void;
//   paywallPreviewsByKey?: PaywallPreviewsByKey;
//   className?: string;
// }

// const FeedPostItem = ({
//   item,
//   language,
//   onClick,
//   onCommentClick,
//   onImageClick,
//   paywallContentsByKey,
//   addPaywallContentsByKey,
//   hasPaywallAccess,
//   addAllowedPaywallKey,
//   paywallPreviewsByKey,
//   className,
// }: FeedPostItemProps) => {
//   const { t } = useRootLoaderData();
//   const { blocks } = item.structure;

//   const [social, setSocial] = useState<ClientSocial>(item);
//   const fetchSocial = async () => {
//     try {
//       const res = await fetchJson<{
//         social: ClientSocial;
//         paywallContents: ClientPaywallContent[];
//       }>(`/api/socials/${bts(item._id)}`);
//       if ((res as any).error?.message) {
//         throw new Error((res as any).error.message);
//       }
//       return res;
//     } catch (error) {
//       console.error('Failed to fetch social:', error);
//       return null;
//     }
//   };
//   const refreshSocial = () => {
//     fetchSocial().then((updatedSocial) => {
//       if (updatedSocial) {
//         setSocial(updatedSocial.social as unknown as ClientSocial);
//       }
//     });
//   };

//   // 본문 클램프
//   const ref = useRef<HTMLParagraphElement>(null);
//   const [isClamped, setIsClamped] = useState<boolean | null>(null);
//   const [clamp, setClamp] = useState(true);
//   useEffect(() => {
//     const el = ref.current;
//     if (!el) return;
//     const observer = new ResizeObserver(() => {
//       setIsClamped(el.scrollHeight > el.clientHeight);
//     });
//     observer.observe(el);
//     return () => observer.disconnect();
//   }, []);
//   const renderBlocks = useMemo(() => {
//     return flattenBlocksForFeedClamp({
//       blocks: blocks as any as SocialBlock[],
//       paywallContentsByKey,
//       hasPaywallAccess,
//     });
//   }, [blocks, paywallContentsByKey, hasPaywallAccess]);
//   const secondMediaIndex = useMemo(() => {
//     return findSecondMediaIndex(renderBlocks);
//   }, [renderBlocks]);
//   const clampedBlocks = useMemo(() => {
//     if (!clamp) return renderBlocks;
//     if (secondMediaIndex >= 0) {
//       // "두 번째 이미지/페이월(locked) 블록부터 보이지 않음"
//       return renderBlocks.slice(0, secondMediaIndex);
//     }
//     return renderBlocks;
//   }, [clamp, renderBlocks, secondMediaIndex]);
//   const visibleBlocks = clamp ? clampedBlocks : renderBlocks;
//   const hasHiddenBlocks = clamp && visibleBlocks.length < renderBlocks.length;
//   // 5줄 초과 clamp + hiddenBlocks 둘 중 하나라도 있으면 readMore 노출
//   const showReadMore = clamp && (isClamped === null || isClamped || hasHiddenBlocks);

//   // BlockView의 내부 PaddingRight 적용을 위해 pl, pr 클래스 분리
//   // NOTE: 현재 showPaidMark 비활성화 이므로 아래 패딩 구분은 의미 없음
//   const prClassName = 'pr-4 @sm:pr-5 @2xl:pr-8 @3xl:pr-8.5';
//   const plClassName = 'pl-4 @sm:pl-5 @2xl:pl-8 @3xl:pl-8.5';

//   // 403 TTL 만료시 서명 재요청 함수
//   const { paymentPaywallContent } = useX402Payment();
//   const handleSignPaywallContents = (key: string) => {
//     paymentPaywallContent({ socialId: bts(social._id), key }).then((data) => {
//       addPaywallContentsByKey?.({
//         [key]: data,
//       });
//       addAllowedPaywallKey?.(key);
//     });
//   };

//   return (
//     <article
//       onClick={() => onClick(item)}
//       className={cn(
//         'flex h-full w-full flex-col items-start bg-background shadow-xs t:rounded-xl dark:shadow-none',
//         'gap-2 py-5 @sm:gap-3 @sm:py-6 @lg:gap-4 @2xl:py-7 @3xl:gap-5 @3xl:py-8',
//         plClassName,
//         className,
//       )}
//     >
//       <div className={cn('flex w-full items-start justify-between gap-4', prClassName)}>
//         <div className="flex items-center gap-2.5">
//           <Avatar
//             src={item.author?.currentAvatar?.largeUrl}
//             fallback={
//               item.author?.currentAvatar?.blurhash ? (
//                 <AvatarBlurhash hash={item.author.currentAvatar.blurhash} />
//               ) : (
//                 item.author.name.substring(0, 2)
//               )
//             }
//             className="size-11 t:size-10"
//           />
//           <div className="flex flex-col gap-1">
//             <div className="flex items-baseline gap-1.5">
//               <h4 className="text-[15px] font-semibold t:text-sm">{item.author.name}</h4>
//               {item.author.handle && (
//                 <p className="text-sm text-muted-foreground t:text-xs">
//                   @{item.author.handle}
//                 </p>
//               )}
//             </div>
//             <p
//               className={cn(
//                 'text-muted-foreground',
//                 'text-[13px] leading-3 text-muted-foreground t:text-[12px] @xl:text-[13px] @xl:leading-3.25 @2xl:text-[14px] @2xl:leading-3.5',
//               )}
//             >
//               {getTimeAgo(item.publishedAt, language)}
//             </p>
//           </div>
//         </div>
//         {/* 추가 메뉴 */}
//         <FeedMore social={social} />
//       </div>
//       <div
//         className={cn(
//           'flex w-full shrink grow flex-col justify-center overflow-hidden',
//           'h-auto gap-2',
//         )}
//       >
//         <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
//           <div
//             ref={ref}
//             className={cn(
//               'flex-1 space-y-3 truncate pt-0.5 leading-normal font-normal whitespace-normal text-foreground/80',
//               { 'line-clamp-5': clamp },
//             )}
//           >
//             {visibleBlocks.map((b, idx) => (
//               <div
//                 key={idx}
//                 className="text-[15px] text-foreground/80 select-none t:text-[14px]"
//               >
//                 <BlockView
//                   key={idx}
//                   socialId={bts(social._id)}
//                   block={b as SocialBlock}
//                   onFullscreen={onImageClick}
//                   imageMaxH={320}
//                   paywallContentsByKey={paywallContentsByKey}
//                   paywallPreviewsByKey={paywallPreviewsByKey}
//                   hasPaywallAccess={hasPaywallAccess}
//                   onSignPaywallContents={handleSignPaywallContents}
//                   showPaidMark={false}
//                   className={prClassName}
//                 />
//               </div>
//             ))}
//           </div>
//         </div>
//         {showReadMore && (
//           <div className={cn('flex w-full justify-start', prClassName)}>
//             <Button
//               variant="link"
//               size="xs"
//               className="px-0 text-brand"
//               onClick={(e) => {
//                 e.stopPropagation();
//                 setClamp(false);
//               }}
//             >
//               {t.words.readMore}
//             </Button>
//           </div>
//         )}
//       </div>
//       <FeedActions
//         social={social}
//         onCommentClick={onCommentClick}
//         refreshSocial={refreshSocial}
//         className={cn('mt-3', prClassName)}
//       />
//     </article>
//   );
// };

// const FeedPostSkeleton = ({ className }: { className?: string }) => {
//   return (
//     <article
//       className={cn(
//         'flex h-full w-full flex-col items-start rounded-xl bg-background shadow-xs dark:shadow-none',
//         'gap-2 px-4 py-5 @sm:gap-3 @sm:px-5 @sm:py-6 @lg:gap-4 @2xl:px-8 @2xl:py-7 @3xl:gap-5 @3xl:px-8.5 @3xl:py-8',
//         className,
//       )}
//     >
//       <div className="flex items-center gap-2.5">
//         <Skeleton
//           className={cn(
//             'flex shrink-0 items-center justify-center overflow-hidden rounded-full',
//             'h-10 w-10',
//           )}
//         />
//         <div className="flex flex-col gap-2">
//           <Skeleton className="h-4 w-20" />
//           <Skeleton className="h-3 w-16" />
//         </div>
//       </div>
//       <div className="mt-1 flex w-full flex-col gap-2">
//         <Skeleton className="h-4 w-3/4" />
//         <Skeleton className="mb-2 h-4 w-2/3" />
//       </div>
//     </article>
//   );
// };
