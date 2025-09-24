import { memo, useEffect, useRef, useState } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { ScrollArea } from '~/components/ui/scroll-area';
import SocialArticleRenderer from '~/components/ui/social-renderer';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import type { FeedType } from '~/hooks/use-feed/types/feed';
import { useTheme } from '~/hooks/use-theme';
import { bts, cn } from '~/lib/utils';

import FeedHeader from './components/feed-header';

interface Props {
  feed: FeedType;
}

export default memo(function MobileFeed({ feed }: Props) {
  const { social, handleSocialChange } = feed;
  const [theme] = useTheme();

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
  }, [social]);

  return (
    <div className="@container flex h-full flex-col bg-input text-foreground">
      {/* 메세지 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100dvh-48px)] shrink-1 grow-1"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <div ref={contentRef}>
          <FeedHeader
            className={cn('px-3 transition-[border-bottom] duration-75', {
              'border-b': scrolled,
            })}
            social={social}
            onSocialChange={handleSocialChange}
          />
          {social && (
            <BlurFadeIn>
              <BlurFadeInContent className="px-5 pb-12" key={bts(social._id)}>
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
            </BlurFadeIn>
          )}
        </div>
      </ScrollArea>
    </div>
  );
});
