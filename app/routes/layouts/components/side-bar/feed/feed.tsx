import { memo, useCallback, useEffect, useRef, useState } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import type { FeedType } from '~/hooks/use-feed/types/feed';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { bts, cn } from '~/lib/utils';
import { FeedTab } from '~/stores/use-side-bar-store';

import FeedDetails from './components/feed-details';
import FeedHeader from './components/feed-header';
import FeedNews from './components/feed-news';

interface Props {
  feed: FeedType;
}

export default memo(function Feed({ feed }: Props) {
  const { t } = useRootLoaderData();
  const { feedTab, handleFeedTabChange, social, handleSocialChange, getListScroll } =
    feed;

  // * 스크롤
  const scrollRef = useRef<HTMLDivElement>(null);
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
  // 리스트 복귀시 스크롤 위치 복원
  const restoreWithRaf = useCallback((el: HTMLElement, top: number) => {
    const prevInline = el.style.scrollBehavior;
    el.style.scrollBehavior = 'auto';
    let tries = 0;
    const tick = () => {
      el.scrollTop = top;
      if (Math.abs(el.scrollTop - top) < 1 || tries++ > 8) {
        requestAnimationFrame(() => {
          el.style.scrollBehavior = prevInline;
        });
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, []);
  useEffect(() => {
    if (social || !scrollRef.current) return;
    const top = getListScroll(feedTab);
    restoreWithRaf(scrollRef.current, top);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [social]);
  // 스크롤 위치 맨 위로
  const scrollToTopInstant = useCallback((el: HTMLElement) => {
    const prev = el.style.scrollBehavior;
    el.style.scrollBehavior = 'auto';
    // 레이아웃 변동 프레임을 건너뛰고 확실히 0으로 고정
    requestAnimationFrame(() => {
      el.scrollTop = 0;
      requestAnimationFrame(() => {
        el.style.scrollBehavior = prev;
      });
    });
  }, []);
  useEffect(() => {
    if (!social || !scrollRef.current) return;
    scrollToTopInstant(scrollRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [social]);

  // ? Debug
  useEffect(() => {
    // console.log('social', social);
  }, [feed]);

  return (
    <div className="@container flex h-full flex-col bg-input text-foreground">
      {/* 피드 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100vh-500px)] shrink-1 grow-1"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <Tabs value={feedTab} onValueChange={handleFeedTabChange} variant="underline">
          <div ref={contentRef}>
            {/* 피드 해더 */}
            <FeedHeader
              className={cn(
                'px-3 transition-[border-bottom] duration-75 @xl:px-5 @2xl:px-6',
                {
                  'border-b': scrolled,
                },
              )}
              social={social}
              onSocialChange={handleSocialChange}
            >
              <TabsList
                className="relative top-[6px]"
                indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80"
              >
                <TabsTrigger value={FeedTab.NEWS} className="mb-2">
                  {t.sideBar.feed.tabs.news}
                </TabsTrigger>
              </TabsList>
            </FeedHeader>

            {/* 피드 바디 */}
            <BlurFadeIn>
              {/* 피드 상세 */}
              {social ? (
                <BlurFadeInContent
                  className="px-5 pb-12 @xl:px-6 @2xl:px-8"
                  key={bts(social._id)}
                >
                  <FeedDetails social={social} />
                </BlurFadeInContent>
              ) : (
                /* 뉴스 */
                <TabsContent value={FeedTab.NEWS}>
                  <BlurFadeInContent key={FeedTab.NEWS}>
                    <FeedNews feed={feed} scrollRef={scrollRef} />
                  </BlurFadeInContent>
                </TabsContent>
              )}
            </BlurFadeIn>
          </div>
        </Tabs>
      </ScrollArea>
    </div>
  );
});
