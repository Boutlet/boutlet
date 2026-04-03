import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { IoArrowBackOutline } from 'react-icons/io5';

import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import PenPost from '~/components/svg/pen-post.svg?react';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { FeedTab, useSideBarStore } from '~/stores/use-side-bar-store';

import FeedHeader from './components/feed-header';
import PostMore from './components/feed-posts/components/post-actions/post-more';
import FeedPostDetails from './components/feed-posts/feed-post-details';
import FeedPosts from './components/feed-posts/feed-posts';
import NewPosts from './components/new-posts';

export default memo(function Feed() {
  const { user, t } = useRootLoaderData();
  const { feedTab, setFeedTab, newPostsCount, post, setScrollRef } = useFeedStore();
  const { setLoginOpen, setWritePostOpen } = useSideBarStore();

  const [, setQueries] = useQueries<{ post?: string }>();
  const { setPost } = useFeedStore();
  const handleBack = () => {
    setQueries(() => {
      const params = new URLSearchParams(window.location.search);
      params.delete('post');
      return params;
    });
    setPost(null);
  };

  // * 스크롤
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setScrollRef(scrollRef);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [scrolled, setScrolled] = useState(false);
  // 레이아웃 변경 감지하여 ScrollArea 강제 리플로우
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!contentRef.current || !scrollRef.current) return;
    const ro = new ResizeObserver(() => {
      const v = scrollRef.current!;
      v.dispatchEvent(new Event('scroll'));
    });
    ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, []);

  // * 피드 작성 다이얼로그
  const handleNoteDialogOpen = () => {
    if (!user) return setLoginOpen(true);
    setWritePostOpen(true);
  };

  const replayKey = useMemo(() => {
    if (feedTab === FeedTab.POSTS) {
      return `feed-posts-${post ? post.id : 'list'}`;
    }
  }, [feedTab, post]);

  // ? Debug
  useEffect(() => {
    // console.log('social', social);
  }, [feedTab]);

  return (
    <div
      className={cn('@container flex h-full flex-col bg-input text-foreground', {
        'bg-background': post,
      })}
    >
      {/* 피드 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="relative h-[calc(100dvh-48px)] shrink grow d:h-[calc(100vh-500px)]"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <SmoothFadeIn
          offsetX={0}
          ref={contentRef}
          replayKey={replayKey}
          className="h-auto"
        >
          {post ? (
            // * 포스트 상세
            <div>
              <FeedHeader scrolled={scrolled} className="bg-background">
                <div className="flex items-center gap-2">
                  <Tooltip>
                    <TooltipTrigger>
                      <Button
                        variant="ghost"
                        size="icon-fit"
                        onClick={handleBack}
                        className="text-foreground/40"
                      >
                        <IoArrowBackOutline />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t.sideBar.feed.goBack}</TooltipContent>
                  </Tooltip>
                </div>
                {/* 가운데 */}
                {post.title && (
                  <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 overflow-hidden text-start">
                    <div className="min-w-0">
                      <h1 className="max-h-8.5 max-w-55 truncate text-xs tracking-tight text-muted-foreground @md:max-w-60 @lg:max-w-72 @xl:max-w-88 @2xl:max-w-md @3xl:max-w-lg">
                        {post.title}
                      </h1>
                    </div>
                  </div>
                )}
                {/* 우측 */}
                <PostMore post={post} variant="header" iconClassName="size-4.5" />
              </FeedHeader>
              <FeedPostDetails scrollRef={scrollRef} />
            </div>
          ) : (
            // * 피드 포스트 리스트
            <Tabs value={feedTab} onValueChange={setFeedTab} variant="underline">
              <FeedHeader scrolled={scrolled} className="bg-input">
                <TabsList
                  className="relative top-1.5"
                  indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80"
                >
                  <TabsTrigger value={FeedTab.POSTS} className="mb-2">
                    {t.sideBar.feed.tabs.feed}
                  </TabsTrigger>
                  {/* <TabsTrigger value={FeedTab.INSIGHTS} className="mb-2">
                  {t.sideBar.feed.tabs.aiInsights}
                </TabsTrigger>
                <TabsTrigger value={FeedTab.NEWS} className="mb-2">
                  {t.sideBar.feed.tabs.news}
                </TabsTrigger> */}
                </TabsList>
                <div className="ml-auto flex items-center gap-2">
                  {feedTab == FeedTab.POSTS && (
                    <Button
                      variant="ghost"
                      onClick={handleNoteDialogOpen}
                      className="gap-1.75 px-3 text-sm tracking-tight text-foreground/90 hover:bg-primary/5 hover:text-primary"
                    >
                      <PenPost />
                      {t.sideBar.feed.post.postButton}
                    </Button>
                  )}
                  {/* {(feedTab === FeedTab.NEWS || feedTab === FeedTab.INSIGHTS) && (
                  <FeedCryptoFilter />
                )} */}
                </div>
                {feedTab === FeedTab.POSTS && newPostsCount && (
                  <NewPosts count={newPostsCount} scrollRef={scrollRef} />
                )}
                {/* {feedTab === FeedTab.INSIGHTS && newInsightsCount && (
                <NewInsights count={newInsightsCount} scrollRef={scrollRef} />
              )} */}
              </FeedHeader>
              <TabsContent value={FeedTab.POSTS}>
                <FeedPosts scrollRef={scrollRef} />
              </TabsContent>
            </Tabs>
          )}
        </SmoothFadeIn>
      </ScrollArea>
    </div>
  );
});
