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

import FeedThin from '~/components/svg/feed-thin.svg?react';
import { DragScroll } from '~/components/ui/drag-scroll';
import { TabsList, TabsTrigger } from '~/components/ui/tabs';
import { useLanguage } from '~/hooks/use-language';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { FEED, useFeedStore } from '~/stores/use-feed-store';

import FeedChannelSheet from '../feed-channel-sheet/feed-channel-sheet';
import FeedChannelTab from './feed-channel-tab';
import SortableFeedChannelTab from './sortable-feed-channel-tab';

interface Props {
  scrollRef: React.RefObject<HTMLDivElement>;
  onRemoveChannel: (channelId: string, channelSlug: string) => void;
  className?: string;
  containerClassName?: string;
}

export default function FeedTabList({
  scrollRef,
  onRemoveChannel,
  className,
  containerClassName,
}: Props) {
  const { t } = useRootLoaderData();
  const { feedChannels, setFeedChannels, feedTab } = useFeedStore();
  const [language] = useLanguage();
  const isMobileOrTablet = useMobileOrTabletQuery();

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

  const channelTabs = useMemo(() => {
    return isMobileOrTablet ? (
      feedChannels.map((channel) => (
        <FeedChannelTab
          key={channel.id}
          channel={channel}
          language={language}
          onRemove={onRemoveChannel}
        />
      ))
    ) : channelSortableIds.length > 0 ? (
      <SortableContext
        items={channelSortableIds}
        strategy={horizontalListSortingStrategy}
      >
        {feedChannels.map((channel) => (
          <SortableFeedChannelTab
            key={channel.id}
            channel={channel}
            language={language}
            onRemove={onRemoveChannel}
          />
        ))}
      </SortableContext>
    ) : null;
  }, [feedChannels, channelSortableIds, language, isMobileOrTablet, onRemoveChannel]);

  const tabsList = useMemo(() => {
    return (
      <TabsList
        className="h-12 w-max min-w-max shrink-0 flex-nowrap p-0"
        indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80 mt-[-0.5px]"
      >
        <TabsTrigger
          value={FEED}
          className="h-12 min-w-20 shrink-0 px-2 data-active:text-primary @md:min-w-22 @lg:min-w-24 dark:data-active:text-primary/80"
        >
          <div className="flex items-center justify-center gap-1.5 pr-1">
            <FeedThin className="size-5" />
            {t.sideBar.feed.tabs.feed}
          </div>
        </TabsTrigger>
        {channelTabs}
      </TabsList>
    );
  }, [t.sideBar.feed.tabs.feed, channelTabs]);

  return (
    <DragScroll
      ref={tabScrollRef}
      showScrollbar={false}
      showEdgeFade
      className={cn('h-12 w-full', className)}
      containerClassName={cn('min-w-max items-center gap-1', containerClassName)}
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
  );
}
