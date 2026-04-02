// import React, { useCallback, useEffect, useState } from 'react';

// import { COMMENTS_PAGE_SIZE } from '~/common/config';
// import type {
//   ClientComment,
//   ClientPaywallContent,
//   ClientSocial,
// } from '~/common/types/client-data.types';
// import BlockView from '~/components/block-view/block-view';
// import { BlurFadeIn } from '~/components/motion/blur-fade-in';
// import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
// import { Separator } from '~/components/ui/separator';
// import { useLanguage } from '~/hooks/use-language';
// import { useDesktopQuery } from '~/hooks/use-media-query';
// import useObserver from '~/hooks/use-observer';
// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import { useX402Payment } from '~/hooks/use-web3/use-x402-payment';
// import { getTimeAgo } from '~/lib/date';
// import type { ContentBlock } from '~/lib/social-note/types/social-block';
// import { bts, cn, fetchJson, formatQuery } from '~/lib/utils';
// import { useFeedStore } from '~/stores/use-feed-store';
// import { useSideBarStore } from '~/stores/use-side-bar-store';
// import { useStreamStore } from '~/stores/use-stream-store';

// import FeedCommentDialog from '../components/feed-actions/components/feed-comment-dialog';
// import FeedCommentFlagDialog from '../components/feed-actions/components/feed-comment-flag-dialog';
// import FeedCommentItem from '../components/feed-actions/components/feed-comment-item';
// import FeedCommentMobileDrawer from '../components/feed-actions/components/feed-comment-mobile-drawer';
// import FeedCommentRemoveAlert from '../components/feed-actions/components/feed-comment-remove-alert';
// import FeedCommentSkeleton from '../components/feed-actions/components/feed-comment-skeleton';
// import FeedFullscreen from './feed-fullscreen';
// import FeedActions from '../components/feed-posts/components/post-actions/post-actions';
// import FeedMore from '../components/feed-posts/components/post-actions/post-more';

// interface Props {
//   social: ClientSocial;
//   ref?: React.Ref<HTMLDivElement>;
//   className?: string;
// }

// export default function FeedSocial({ social: initialSocial, ref, className }: Props) {
//   const { user } = useRootLoaderData();
//   const [language] = useLanguage();

//   const [social, setSocial] = useState<ClientSocial>(initialSocial);
//   const fetchSocial = async () => {
//     try {
//       const res = await fetchJson<{
//         social: ClientSocial;
//         paywallContents: ClientPaywallContent[];
//       }>(`/api/socials/${bts(social._id)}`);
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

//   // 본문 블록
//   const blocks = (social.structure.blocks ?? []) as ContentBlock[];

//   // 이미지 풀스크린
//   const {
//     socialPaywallContentsByKey,
//     socialPaywallPreviewsByKey,
//     addPaywallContentsByKey,
//     addAllowedPaywallKey,
//     hasAllowedSocialPaywallKey,
//     fullscreen,
//     handleFullscreenChange,
//   } = useFeedStore();
//   const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
//   const handleImageClick = useCallback(
//     (url: string) => {
//       setFullscreenSrc(url);
//       handleFullscreenChange(true);
//     },
//     [handleFullscreenChange],
//   );

//   // * 코멘트 다이얼로그
//   const [commentDialogOpen, setCommentDialogOpen] = useState(false);
//   const handleCommentOpen = () => {
//     refreshSocial();
//     setCommentDialogOpen(true);
//   };

//   // * 댓글 목록
//   const [comments, setComments] = useState<ClientComment[] | null>(null);
//   const [isLoadingComments, setIsLoadingComments] = useState(false);
//   const [offset, setOffset] = useState<number | null>(0);
//   const fetchComments = async (ofs: number) => {
//     try {
//       const query = formatQuery({
//         limit: COMMENTS_PAGE_SIZE,
//         offset: ofs,
//       });
//       const data = await fetchJson<{ items: ClientComment[]; offset: number | null }>(
//         `/api/socials/${social.id}/comments?${query}`,
//       );
//       if ((data as any)?.message) {
//         throw new Error((data as any).message);
//       }
//       return data;
//     } catch (error) {
//       console.error('Failed to fetch comments:', error);
//     }
//   };

//   // * 댓글 무한 스크롤
//   const { observerTarget } = useObserver(
//     comments ?? [],
//     () => {
//       if (isLoadingComments || offset === null) return;
//       setIsLoadingComments(true);
//       fetchComments(offset)
//         .then((data) => {
//           if (Array.isArray(data.items) && data.items.length > 0) {
//             setComments((prev) => {
//               if (prev) {
//                 return [...prev, ...data.items] as unknown as ClientComment[];
//               }
//               return data.items as unknown as ClientComment[];
//             });
//           }
//           setOffset(data.offset ?? null);
//         })
//         .finally(() => {
//           setIsLoadingComments(false);
//         });
//     },
//     {
//       threshold: 1,
//       rootMargin: '50px',
//     },
//   );

//   // * 스트림 업데이트 반영
//   const streamStore = useStreamStore();
//   useEffect(() => {
//     if (!social?.id) return;
//     if (!streamStore.addedComments || !streamStore.addedComments[social?.id]) return;
//     requestAnimationFrame(() => {
//       const newComments = streamStore.addedComments[social.id].filter(
//         (c) => c.author.id !== user?.id,
//       );
//       setComments((prev) => {
//         if (prev) {
//           const noDupMap = new Map<string, ClientComment>();
//           prev.forEach((c) => noDupMap.set(c.id, c));
//           newComments.forEach((c) => noDupMap.set(c.id, c as unknown as ClientComment));
//           const noDupComments = Array.from(noDupMap.values());
//           return noDupComments.sort(
//             (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
//           );
//         }
//         return newComments as unknown as ClientComment[];
//       });
//     });
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [streamStore.addedComments]);

//   useEffect(() => {
//     if (!social?.id) return;
//     if (!streamStore.removedComments || !streamStore.removedComments[social?.id]) return;
//     requestAnimationFrame(() => {
//       const removedIds = streamStore.removedComments[social.id];
//       setComments((prev) => {
//         if (prev) {
//           return prev.filter((c) => !removedIds.includes(c.id));
//         }
//         return prev;
//       });
//     });
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [streamStore.removedComments]);

//   const sideBarStore = useSideBarStore();

//   // * 댓글 삭제 알림
//   const [removeComment, setRemoveComment] = useState<ClientComment | null>(null);
//   const [isRemoveAlertOpen, setIsRemoveAlertOpen] = useState(false);
//   const handleOpenRemoveAlert = (comment: ClientComment) => {
//     if (!user) return sideBarStore.handleLoginOpenChange(true);
//     setRemoveComment(comment);
//     setIsRemoveAlertOpen(true);
//   };

//   // * 댓글 신고 다이얼로그
//   const [flagComment, setFlagComment] = useState<ClientComment | null>(null);
//   const [isFlagDialogOpen, setIsFlagDialogOpen] = useState(false);
//   const handleOpenFlagDialog = (comment: ClientComment) => {
//     if (!user) return sideBarStore.handleLoginOpenChange(true);
//     setFlagComment(comment);
//     setIsFlagDialogOpen(true);
//   };

//   const isDesktop = useDesktopQuery();

//   useEffect(() => {
//     if (social?.id) {
//       if (social && social.commentCount > 0) {
//         setComments(null);
//         setOffset(0);
//         setIsLoadingComments(true);
//         fetchComments(0)
//           .then((data) => {
//             if (Array.isArray(data.items) && data.items.length > 0) {
//               setComments(data.items as unknown as ClientComment[]);
//             } else {
//               setComments([]);
//             }
//             setOffset(data.offset ?? null);
//           })
//           .finally(() => {
//             setIsLoadingComments(false);
//           });
//       } else {
//         setComments([]);
//         setOffset(null);
//       }
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [social.id]);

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

//   // ? Debug
//   useEffect(() => {}, []);

//   return (
//     <article className={className} ref={ref}>
//       <div className="mt-4 flex items-start justify-between gap-2 text-sm t:items-center">
//         <div className="flex items-center gap-2.5">
//           <Avatar
//             src={social.author?.currentAvatar?.largeUrl}
//             fallback={
//               social.author?.currentAvatar?.blurhash ? (
//                 <AvatarBlurhash hash={social.author.currentAvatar.blurhash} />
//               ) : (
//                 social.author.name.substring(0, 2)
//               )
//             }
//             className="size-10"
//           />
//           <div className="flex flex-col gap-1">
//             <div className="flex items-baseline gap-1.5">
//               <h4 className="text-base font-semibold">{social.author.name}</h4>
//               {social.author.handle && (
//                 <p className="text-sm text-muted-foreground">@{social.author.handle}</p>
//               )}
//             </div>
//             <p
//               className={cn(
//                 'text-muted-foreground',
//                 'text-[13px] leading-3.25 text-muted-foreground @xl:text-[14px] @xl:leading-3.5 @2xl:text-[15px] @2xl:leading-3.75',
//               )}
//             >
//               {getTimeAgo(social.publishedAt, language)}
//             </p>
//           </div>
//         </div>
//         {/* 추가 메뉴 */}
//         <FeedMore social={social} size="md" />
//       </div>

//       <section className="mt-6 space-y-4 t:mt-8">
//         {blocks.map((b, idx) => (
//           <div key={idx} className="text-[15px] leading-normal text-foreground/80">
//             <BlockView
//               key={idx}
//               socialId={bts(social._id)}
//               block={b}
//               onFullscreen={handleImageClick}
//               imageMaxH={480}
//               paywallContentsByKey={socialPaywallContentsByKey}
//               paywallPreviewsByKey={socialPaywallPreviewsByKey}
//               hasPaywallAccess={hasAllowedSocialPaywallKey}
//               onSignPaywallContents={handleSignPaywallContents}
//               paidClassName="-left-0 t:-left-6.5"
//             />
//           </div>
//         ))}
//       </section>

//       {social.publishedAt && (
//         <div className="mt-8 flex flex-wrap justify-between gap-0.5 t:mt-10">
//           <time
//             dateTime={new Date(social.publishedAt).toISOString()}
//             className="text-sm tracking-tight text-muted-foreground @lg:tracking-normal"
//           >
//             {new Date(social.publishedAt).toLocaleString()}
//           </time>
//           {social.editedAt && (
//             <time
//               dateTime={new Date(social.editedAt).toISOString()}
//               className="text-sm tracking-tight text-muted-foreground @lg:tracking-normal"
//             >
//               {new Date(social.editedAt).toLocaleString()}
//             </time>
//           )}
//         </div>
//       )}

//       <Separator className="mt-4" />
//       <FeedActions
//         social={social}
//         onCommentClick={handleCommentOpen}
//         refreshSocial={refreshSocial}
//         size="md"
//         className="mt-3 items-start"
//         innerClassName="items-start"
//       />

//       {isDesktop ? (
//         <FeedCommentDialog
//           open={commentDialogOpen}
//           onOpenChange={setCommentDialogOpen}
//           social={social}
//           refreshSocial={refreshSocial}
//           onImageClick={handleImageClick}
//           paywallContentsByKey={socialPaywallContentsByKey}
//           paywallPreviewsByKey={socialPaywallPreviewsByKey}
//           hasPaywallAccess={hasAllowedSocialPaywallKey}
//           addPaywallContentsByKey={addPaywallContentsByKey}
//           addAllowedPaywallKey={addAllowedPaywallKey}
//         />
//       ) : (
//         <FeedCommentMobileDrawer
//           open={commentDialogOpen}
//           onOpenChange={setCommentDialogOpen}
//           social={social}
//           refreshSocial={refreshSocial}
//         />
//       )}

//       <Separator className="mt-3 mb-2" />
//       {/* 기존 댓글 */}
//       <BlurFadeIn>
//         {(social.commentCount > 0 || comments?.length > 0) && (
//           <div className="space-y-5.5 py-4">
//             {comments === null &&
//               Array.from({ length: Math.min(social.commentCount - 1, 9) }).map((_, i) => (
//                 <FeedCommentSkeleton key={i} />
//               ))}
//             {comments?.map((comment) => (
//               <FeedCommentItem
//                 key={comment.id}
//                 comment={comment}
//                 onRemove={() => handleOpenRemoveAlert(comment)}
//                 onFlag={() => handleOpenFlagDialog(comment)}
//                 size="md"
//               />
//             ))}
//             {isLoadingComments && <FeedCommentSkeleton />}
//           </div>
//         )}
//         {observerTarget && offset !== null && !isLoadingComments && (
//           <div ref={observerTarget} />
//         )}
//       </BlurFadeIn>

//       {social && removeComment && (
//         <FeedCommentRemoveAlert
//           open={isRemoveAlertOpen}
//           onOpenChange={setIsRemoveAlertOpen}
//           socialId={social.id!}
//           comment={removeComment!}
//         />
//       )}
//       {social && flagComment && (
//         <FeedCommentFlagDialog
//           open={isFlagDialogOpen}
//           onOpenChange={setIsFlagDialogOpen}
//           socialId={social.id!}
//           comment={flagComment!}
//         />
//       )}

//       {/* 이미지 풀스크린 */}
//       <FeedFullscreen
//         open={fullscreen}
//         onOpenChange={handleFullscreenChange}
//         src={fullscreenSrc || ''}
//       />
//     </article>
//   );
// }
