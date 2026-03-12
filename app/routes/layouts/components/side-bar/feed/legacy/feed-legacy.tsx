// import { memo, useEffect, useRef, useState } from 'react';

// import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
// import { Button } from '~/components/ui/button';
// import { ScrollArea } from '~/components/ui/scroll-area';
// import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
// import type { FeedType } from '~/hooks/use-feed/types/feed.types';
// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import { restoreWithRaf, scrollToTopInstant } from '~/lib/scroll';
// import { bts, cn } from '~/lib/utils';
// import { FeedTab, useSideBarStore } from '~/stores/use-side-bar-store';

// import FeedCryptoFilter from './components/feed-crypto-filter/feed-crypto-filter';
// import FeedDetails from './components/feed-details';
// import FeedHeader from './components/feed-header';
// import FeedInsights from './components/feed-insights';
// import FeedNews from './components/feed-news';
// import FeedPosts from './components/feed-posts';
// import NewInsights from './components/new-insights';
// import NewPosts from './components/new-posts';

// interface Props {
//   feed: FeedType;
// }

// export default memo(function Feed({ feed }: Props) {
//   const { user, t } = useRootLoaderData();
//   const {
//     feedTab,
//     handleFeedTabChange,
//     social,
//     newPostsCount,
//     newInsightsCount,
//     setScrollRef,
//     handleSocialChange,
//     getListScroll,
//   } = feed;
//   const { handleLoginOpenChange, handleSocialNoteOpenChange } = useSideBarStore();

//   // * 스크롤
//   const scrollRef = useRef<HTMLDivElement>(null);
//   useEffect(() => {
//     setScrollRef(scrollRef);
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, []);
//   const [scrolled, setScrolled] = useState(false);
//   // 레이아웃 변경 감지하여 ScrollArea 강제 리플로우
//   const contentRef = useRef<HTMLDivElement>(null);
//   useEffect(() => {
//     if (!contentRef.current || !scrollRef.current) return;
//     const ro = new ResizeObserver(() => {
//       const v = scrollRef.current!;
//       v.dispatchEvent(new Event('scroll'));
//     });
//     ro.observe(contentRef.current);
//     return () => ro.disconnect();
//   }, []);
//   // 리스트 복귀시 스크롤 위치 복원, 상세 진입시 최상단으로
//   const prevSocialId = useRef<string | null>(null);
//   useEffect(() => {
//     if (!scrollRef.current) return;
//     if (social) {
//       if (prevSocialId.current !== social.id) {
//         scrollToTopInstant(scrollRef.current);
//       }
//       prevSocialId.current = social?.id;
//     } else {
//       const top = getListScroll(feedTab);
//       restoreWithRaf(scrollRef.current, top);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [social]);

//   // * 피드 작성 다이얼로그
//   const handleNoteDialogOpen = () => {
//     if (!user) return handleLoginOpenChange(true);
//     handleSocialNoteOpenChange(true);
//   };

//   // ? Debug
//   useEffect(() => {
//     // console.log('social', social);
//   }, [feed]);

//   return (
//     <div className="@container flex h-full flex-col bg-input text-foreground">
//       {/* 피드 영역 */}
//       <ScrollArea
//         ref={scrollRef}
//         className="h-[calc(100vh-500px)] shrink grow"
//         onScroll={(e) => {
//           if (e.currentTarget.scrollTop > 8 && !scrolled) {
//             setScrolled(true);
//           } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
//             setScrolled(false);
//           }
//         }}
//       >
//         <Tabs value={feedTab} onValueChange={handleFeedTabChange} variant="underline">
//           <div ref={contentRef}>
//             {/* 피드 해더 */}
//             <FeedHeader
//               className={cn(
//                 'border-b border-transparent px-3 transition-[border-bottom] duration-75 @xl:px-5 @2xl:px-6',
//                 {
//                   'border-border': scrolled,
//                 },
//               )}
//               social={social}
//               onSocialChange={handleSocialChange}
//             >
//               <TabsList
//                 className="relative top-1.5"
//                 indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80"
//               >
//                 <TabsTrigger value={FeedTab.POSTS} className="mb-2">
//                   {t.sideBar.feed.tabs.posts}
//                 </TabsTrigger>
//                 <TabsTrigger value={FeedTab.INSIGHTS} className="mb-2">
//                   {t.sideBar.feed.tabs.aiInsights}
//                 </TabsTrigger>
//                 <TabsTrigger value={FeedTab.NEWS} className="mb-2">
//                   {t.sideBar.feed.tabs.news}
//                 </TabsTrigger>
//               </TabsList>
//               <div className="ml-auto flex items-center gap-2">
//                 {feedTab == FeedTab.POSTS && (
//                   <Button
//                     size="sm"
//                     variant="secondary"
//                     className="mr-1 border bg-background text-foreground dark:bg-foreground/90 dark:text-background/90"
//                     onClick={handleNoteDialogOpen}
//                   >
//                     Post
//                   </Button>
//                 )}
//                 {(feedTab === FeedTab.NEWS || feedTab === FeedTab.INSIGHTS) && (
//                   <FeedCryptoFilter />
//                 )}
//               </div>
//               {feedTab === FeedTab.POSTS && newPostsCount && (
//                 <NewPosts count={newPostsCount} scrollRef={scrollRef} />
//               )}
//               {feedTab === FeedTab.INSIGHTS && newInsightsCount && (
//                 <NewInsights count={newInsightsCount} scrollRef={scrollRef} />
//               )}
//             </FeedHeader>

//             {/* 피드 바디 */}
//             <BlurFadeIn>
//               {/* 피드 상세 */}
//               {social ? (
//                 <BlurFadeInContent
//                   className="px-5 pb-12 @md:px-7 @xl:px-8 @2xl:px-10"
//                   key={bts(social._id)}
//                 >
//                   <FeedDetails social={social} />
//                 </BlurFadeInContent>
//               ) : (
//                 <>
//                   {/* 포스트 */}
//                   <TabsContent value={FeedTab.POSTS}>
//                     <BlurFadeInContent key={FeedTab.POSTS}>
//                       <FeedPosts feed={feed} scrollRef={scrollRef} />
//                     </BlurFadeInContent>
//                   </TabsContent>
//                   {/* AI 인사이트 */}
//                   <TabsContent value={FeedTab.INSIGHTS}>
//                     <BlurFadeInContent key={FeedTab.INSIGHTS}>
//                       <FeedInsights feed={feed} scrollRef={scrollRef} />
//                     </BlurFadeInContent>
//                   </TabsContent>
//                   {/* 뉴스 */}
//                   <TabsContent value={FeedTab.NEWS}>
//                     <BlurFadeInContent key={FeedTab.NEWS}>
//                       <FeedNews feed={feed} scrollRef={scrollRef} />
//                     </BlurFadeInContent>
//                   </TabsContent>
//                 </>
//               )}
//             </BlurFadeIn>
//           </div>
//         </Tabs>
//       </ScrollArea>
//     </div>
//   );
// });
