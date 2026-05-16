import { useCallback, useEffect } from 'react';

import { CRYPTO_NEWS_SLUG } from '~/common/channel';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import PenPost from '~/components/svg/pen-post.svg?react';
import { Button } from '~/components/ui/button';
import { Tabs } from '~/components/ui/tabs';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { FEED, useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import FeedHeader from './components/feed-header';
import FeedNews from './components/feed-news/feed-news';
import FeedPosts from './components/feed-posts/feed-posts';
import FeedTabList from './components/feed-tab/feed-tab-list';
import NewPosts from './components/new-posts';

interface Props {
  scrollRef: React.RefObject<HTMLDivElement>;
  scrolled: boolean;
}

export default function FeedTabPage({ scrollRef, scrolled }: Props) {
  const { t, user } = useRootLoaderData();
  const {
    removeFeedChannel,
    feedChannels,
    feedTab,
    setFeedTab,
    newPostsCount,
    channelFeeds,
    setNewPostsCount,
    setChannelNewPostsCount,
  } = useFeedStore();
  const { setLoginOpen, setWritePostOpen } = useSideBarStore();

  // * 피드 작성 다이얼로그
  const handleNoteDialogOpen = () => {
    if (!user) return setLoginOpen(true);
    setWritePostOpen(true);
  };

  // * 탭 채널 제거
  const handleRemoveChannel = useCallback(
    (channelId: string, channelSlug: string) => {
      removeFeedChannel(channelId);
      if (useFeedStore.getState().feedTab === channelSlug) {
        setFeedTab(FEED);
      }
    },
    [removeFeedChannel, setFeedTab],
  );

  /** 제어 Tabs에 해당하는 트리거가 없을 때 발생하는 동기화 루프 방지 */
  useEffect(() => {
    if (!feedTab) {
      setFeedTab(FEED, false);
      return;
    }
    if (feedTab === FEED || feedTab === CRYPTO_NEWS_SLUG) {
      return;
    }
    if (feedChannels.length === 0) {
      return;
    }
    const slugSet = new Set(feedChannels.map((channel) => channel.slug));
    if (!slugSet.has(feedTab)) {
      setFeedTab(FEED, false);
    }
  }, [feedTab, feedChannels, setFeedTab]);

  const handleTabsValueChange = useCallback(
    (value: string) => {
      if (value === useFeedStore.getState().feedTab) return;
      setFeedTab(value, true);
    },
    [setFeedTab],
  );

  const displayNewPostsCount =
    !feedTab || feedTab === FEED
      ? newPostsCount
      : (channelFeeds[feedTab]?.newPostsCount ?? null);

  const clearNewPostsBanner = () => {
    if (!feedTab || feedTab === FEED) {
      setNewPostsCount(null);
    } else {
      setChannelNewPostsCount(feedTab, null);
    }
  };

  return (
    <Tabs
      value={feedTab}
      onValueChange={handleTabsValueChange}
      variant="underline"
      className="relative w-full"
    >
      <FeedHeader
        scrolled={scrolled}
        className="justify-start bg-input"
        data-feed-header="true"
      >
        {/* 탭 리스트 */}
        <div className="min-w-0 flex-1 overflow-hidden">
          <FeedTabList scrollRef={scrollRef} onRemoveChannel={handleRemoveChannel} />
        </div>

        {/* 우측 기능 버튼 */}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={handleNoteDialogOpen}
            className="gap-1.75 px-3 text-sm tracking-tight text-foreground/90 hover:bg-primary/5 hover:text-primary"
          >
            <PenPost />
            {t.sideBar.feed.post.postButton}
          </Button>
        </div>
        {displayNewPostsCount && (
          <NewPosts
            count={displayNewPostsCount}
            scrollRef={scrollRef}
            onAfterScrollToTop={clearNewPostsBanner}
          />
        )}
      </FeedHeader>

      {/* 탭 내용 */}
      <SmoothFadeIn
        replayKey={feedTab}
        offsetX={0}
        filterDuration={0.2}
        opacityDuration={0.14}
      >
        {feedTab === CRYPTO_NEWS_SLUG ? (
          <FeedNews scrollRef={scrollRef} />
        ) : (
          <FeedPosts scrollRef={scrollRef} />
        )}
      </SmoothFadeIn>
    </Tabs>
  );
}
