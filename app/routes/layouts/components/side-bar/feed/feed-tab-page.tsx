import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToHorizontalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
} from '@dnd-kit/sortable';
import { useEffect, useMemo, useRef } from 'react';

import { CRYPTO_NEWS_SLUG } from '~/common/channel';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import FeedThin from '~/components/svg/feed-thin.svg?react';
import PenPost from '~/components/svg/pen-post.svg?react';
import { Button } from '~/components/ui/button';
import { DragScroll } from '~/components/ui/drag-scroll';
import { Tabs, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { useLanguage } from '~/hooks/use-language';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { FEED, useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import FeedChannelSheet from './components/feed-channel-sheet/feed-channel-sheet';
import FeedChannelTab from './components/feed-channel-tab';
import FeedHeader from './components/feed-header';
import FeedNews from './components/feed-news/feed-news';
import FeedPosts from './components/feed-posts/feed-posts';
import NewPosts from './components/new-posts';
import SortableFeedChannelTab from './components/sortable-feed-channel-tab';

interface Props {
  scrollRef: React.RefObject<HTMLDivElement>;
  scrolled: boolean;
}

export default function FeedTabPage({ scrollRef, scrolled }: Props) {
  const { t, user } = useRootLoaderData();
  const {
    feedChannels,
    setFeedChannels,
    removeFeedChannel,
    feedTab,
    setFeedTab,
    newPostsCount,
    channelFeeds,
    setNewPostsCount,
    setChannelNewPostsCount,
  } = useFeedStore();
  const { setLoginOpen, setWritePostOpen } = useSideBarStore();
  const [language] = useLanguage();
  const isMobileOrTablet = useMobileOrTabletQuery();

  // * 피드 작성 다이얼로그
  const handleNoteDialogOpen = () => {
    if (!user) return setLoginOpen(true);
    setWritePostOpen(true);
  };

  // * 탭 채널 제거
  const handleRemoveChannel = (channelId: string, channelSlug: string) => {
    removeFeedChannel(channelId);
    if (feedTab === channelSlug) {
      setFeedTab(FEED);
    }
  };
  useEffect(() => {
    if (!feedTab) setFeedTab(FEED);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedTab]);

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

  // * 탭 스크롤 위치 조정
  const tabScrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const container = tabScrollRef.current;
    if (!container) return;
    const activeTab = container.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]',
    );
    if (!activeTab) return;
    activeTab.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }, [feedTab]);

  const channelSortableIds = useMemo(
    () => feedChannels.map((channel) => channel.id),
    [feedChannels],
  );

  const lockedFeedScrollTopRef = useRef<number | null>(null);

  const lockFeedScroll = () => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    lockedFeedScrollTopRef.current = viewport.scrollTop;
    viewport.style.overflowY = 'hidden';
  };

  const unlockFeedScroll = () => {
    const viewport = scrollRef.current;
    if (viewport) viewport.style.overflowY = '';
    lockedFeedScrollTopRef.current = null;
  };

  const enforceFeedScrollLock = () => {
    const viewport = scrollRef.current;
    const lockedTop = lockedFeedScrollTopRef.current;
    if (!viewport || lockedTop === null) return;
    if (viewport.scrollTop !== lockedTop) {
      viewport.scrollTop = lockedTop;
    }
  };

  const reorderSensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  const handleChannelDragStart = () => {
    lockFeedScroll();
  };

  const handleChannelDragMove = () => {
    enforceFeedScrollLock();
  };

  const handleChannelDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    enforceFeedScrollLock();
    unlockFeedScroll();

    if (!over || active.id === over.id) return;

    const oldIndex = channelSortableIds.indexOf(String(active.id));
    const newIndex = channelSortableIds.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    setFeedChannels(arrayMove(feedChannels, oldIndex, newIndex), true);
  };

  const handleChannelDragCancel = () => {
    enforceFeedScrollLock();
    unlockFeedScroll();
  };

  const channelTabs = isMobileOrTablet ? (
    feedChannels.map((channel) => (
      <FeedChannelTab
        key={channel.id}
        channel={channel}
        language={language}
        onRemove={handleRemoveChannel}
      />
    ))
  ) : channelSortableIds.length > 0 ? (
    <SortableContext items={channelSortableIds} strategy={horizontalListSortingStrategy}>
      {feedChannels.map((channel) => (
        <SortableFeedChannelTab
          key={channel.id}
          channel={channel}
          language={language}
          onRemove={handleRemoveChannel}
        />
      ))}
    </SortableContext>
  ) : null;

  const tabsList = (
    <TabsList
      className="h-12 w-max min-w-max shrink-0 flex-nowrap p-0"
      indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80"
    >
      <TabsTrigger
        value={FEED}
        className="h-12 shrink-0 px-2 data-active:text-primary dark:data-active:text-primary/80"
      >
        <div className="flex items-center gap-1.5">
          <FeedThin className="size-5" />
          {t.sideBar.feed.tabs.feed}
        </div>
      </TabsTrigger>
      {channelTabs}
    </TabsList>
  );

  return (
    <Tabs
      value={feedTab}
      onValueChange={(value) => setFeedTab(value, true)}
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
          <DragScroll
            ref={tabScrollRef}
            showScrollbar={false}
            showEdgeFade
            className="h-12 w-full"
            containerClassName="min-w-max items-center gap-1"
          >
            {isMobileOrTablet ? (
              tabsList
            ) : (
              <DndContext
                sensors={reorderSensors}
                collisionDetection={closestCenter}
                autoScroll={false}
                onDragStart={handleChannelDragStart}
                onDragMove={handleChannelDragMove}
                onDragEnd={handleChannelDragEnd}
                onDragCancel={handleChannelDragCancel}
                modifiers={[restrictToHorizontalAxis]}
              >
                {tabsList}
              </DndContext>
            )}

            <FeedChannelSheet />
          </DragScroll>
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
