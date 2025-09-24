import { memo, useEffect, useRef, useState } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { ScrollArea } from '~/components/ui/scroll-area';
import SocialArticleRenderer from '~/components/ui/social-renderer';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import type { FeedType } from '~/hooks/use-feed/types/feed';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useTheme } from '~/hooks/use-theme';
// import useQueries from '~/hooks/use-queries';
import { bts, cn } from '~/lib/utils';
import { FeedTab } from '~/stores/use-side-bar-store';

import FeedHeader from './components/feed-header';

interface Props {
  feed: FeedType;
}

export default memo(function Feed({ feed }: Props) {
  const { t } = useRootLoaderData();
  const [theme] = useTheme();
  const { feedTab, handleFeedTabChange, social, handleSocialChange } = feed;

  // * 스크롤
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  // * 레이아웃 변경 감지하여 ScrollArea 강제 리플로우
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
                  {social.provider.logoSvg && (
                    <div className="pt-2">
                      <a
                        href={social.provider.baseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <SvgRenderer
                          svg={
                            theme === 'light'
                              ? social.provider.logoSvg
                              : social.provider.logoDarkSvg
                          }
                          className="h-10 w-auto"
                          replaceViewBox={false}
                        />
                      </a>
                    </div>
                  )}
                  <SocialArticleRenderer social={social} />
                </BlurFadeInContent>
              ) : (
                /* 뉴스 */
                <TabsContent value={FeedTab.NEWS}>
                  <BlurFadeInContent key={FeedTab.NEWS}>
                    <div className="h-[2000px]">{/* tetst */}</div>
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
