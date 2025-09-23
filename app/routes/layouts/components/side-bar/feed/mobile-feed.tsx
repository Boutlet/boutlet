import { useEffect, useRef, useState } from 'react';

import type { ClientSocial } from '~/common/types';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { ScrollArea } from '~/components/ui/scroll-area';
import SocialArticleRenderer from '~/components/ui/social-renderer';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { useTheme } from '~/hooks/use-theme';
// import useQueries from '~/hooks/use-queries';
import { bts, cn } from '~/lib/utils';

import FeedHeader from './components/feed-header';

interface Props {
  social: ClientSocial | null;
  setSocial: React.Dispatch<React.SetStateAction<ClientSocial | null>>;
}

export default function MobileFeed({ social, setSocial }: Props) {
  // const [queries, setQueries] = useQueries<{
  //   feed?: string;
  // }>();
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
            className={cn(
              'px-3 transition-[border-bottom] duration-75 @xl:px-5 @2xl:px-6',
              {
                'border-b': scrolled,
              },
            )}
            social={social}
            setSocial={setSocial}
          />
          {social && (
            <BlurFadeIn>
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
            </BlurFadeIn>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
