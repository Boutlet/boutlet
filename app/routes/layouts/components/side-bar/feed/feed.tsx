import { memo, useEffect, useMemo, useRef, useState } from 'react';

import { BlurFadeIn, BlurFadeInPlayableContent } from '~/components/motion/blur-fade-in';
import PenPost from '~/components/svg/pen-post.svg?react';
import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { FeedTab, useSideBarStore } from '~/stores/use-side-bar-store';

import FeedHeader from './components/feed-header';
import PostDetails from './components/feed-posts/components/post-details/post-details';
import FeedPosts from './components/feed-posts/feed-posts';
import NewPosts from './components/new-posts';

export default memo(function Feed() {
  const { user, t } = useRootLoaderData();
  const { feedTab, setFeedTab, newPostsCount, post, setScrollRef } = useFeedStore();
  const { setLoginOpen, setWritePostOpen } = useSideBarStore();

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
    if (feedTab === FeedTab.POSTS) return 1;
  }, [feedTab]);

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
        className="h-[calc(100dvh-48px)] shrink grow d:h-[calc(100vh-500px)]"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <Tabs value={feedTab} onValueChange={setFeedTab} variant="underline">
          <div ref={contentRef}>
            {/* 피드 해더 */}
            <FeedHeader
              post={post}
              className={cn(
                'border-b border-transparent px-3 transition-[border-bottom] duration-75 @xl:px-5 @2xl:px-6',
                {
                  'border-border': scrolled,
                  'bg-background!': post,
                },
              )}
            >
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

            {/* 피드 바디 */}
            <BlurFadeIn>
              {/* 피드 상세 */}
              {post ? (
                <BlurFadeInPlayableContent replayKey={replayKey}>
                  <PostDetails />
                </BlurFadeInPlayableContent>
              ) : (
                <BlurFadeInPlayableContent replayKey={replayKey}>
                  {/* 포스트 */}
                  <TabsContent value={FeedTab.POSTS}>
                    <FeedPosts scrollRef={scrollRef} />
                  </TabsContent>
                  {/* AI 인사이트 */}
                  {/* <TabsContent value={FeedTab.INSIGHTS}>
                    <BlurFadeInContent key={FeedTab.INSIGHTS}>
                      <FeedInsights feed={feed} scrollRef={scrollRef} />
                    </BlurFadeInContent>
                  </TabsContent> */}
                  {/* 뉴스 */}
                  {/* <TabsContent value={FeedTab.NEWS}>
                    <BlurFadeInContent key={FeedTab.NEWS}>
                      <FeedNews feed={feed} scrollRef={scrollRef} />
                    </BlurFadeInContent>
                  </TabsContent> */}
                </BlurFadeInPlayableContent>
              )}
            </BlurFadeIn>
          </div>
        </Tabs>
      </ScrollArea>
    </div>
  );
});
