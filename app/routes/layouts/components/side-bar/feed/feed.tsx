import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { ScrollArea } from '~/components/ui/scroll-area';
import { cn } from '~/lib/utils';
import usePostContentData from '~/routes/pages/post/hooks/use-post-content-data';
import { useCryptoNewsStore } from '~/stores/use-crypto-news-store';
import { useFeedStore } from '~/stores/use-feed-store';

import type { RenderFilesById } from '../../post/renderer/types/post-renderer.types';
import FeedNewsPage from './feed-news-page';
import FeedPostPage from './feed-post-page';
import FeedTabPage from './feed-tab-page';

export default memo(function Feed() {
  const { replayKey, replay, setScrollRef } = useFeedStore();
  const { post, filesById, codeHtmlsById, paywallsByKey, lockedPaywallsByKey } =
    usePostContentData();
  const { newsDetails } = useCryptoNewsStore();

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

  const contentsKind = useMemo(() => {
    if (post) return 'post';
    if (newsDetails) return 'news';
    return 'feed';
  }, [post, newsDetails]);

  // * SmoothFadeIn 리플레이 관리
  const replayTargetKey = useMemo(() => {
    if (post) return `post:${post.id}`;
    if (newsDetails) return `news:${newsDetails.id}`;
    return 'feed:list';
  }, [post, newsDetails]);

  useLayoutEffect(() => {
    replay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayTargetKey]);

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
          {contentsKind === 'post' ? (
            // * 포스트 상세
            <FeedPostPage
              post={post}
              filesById={filesById as RenderFilesById}
              codeHtmlsById={codeHtmlsById}
              paywallsByKey={paywallsByKey}
              lockedPaywallsByKey={lockedPaywallsByKey}
              scrollRef={scrollRef}
              scrolled={scrolled}
            />
          ) : contentsKind === 'news' ? (
            // * 뉴스 상세
            <FeedNewsPage scrollRef={scrollRef} scrolled={scrolled} />
          ) : (
            // * 탭형 피드, 채널
            <FeedTabPage scrollRef={scrollRef} scrolled={scrolled} />
          )}
        </SmoothFadeIn>
      </ScrollArea>
    </div>
  );
});
