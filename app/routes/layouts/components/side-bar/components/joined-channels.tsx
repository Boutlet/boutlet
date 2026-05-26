import {
  closestCenter,
  DndContext,
  type DragCancelEvent,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useCallback, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';

import type { ChannelPreview } from '~/common/types/data.types';
import { DragScrollY } from '~/components/ui/drag-scroll';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import SortableJoinedChannel from './sortable-joined-channel';

export default function JoinedChannels() {
  const { tab, handleTabChange, joinedChannels, position, reorderJoinedChannels } =
    useSideBarStore(
      useShallow((state) => ({
        tab: state.tab,
        handleTabChange: state.handleTabChange,
        joinedChannels: state.joinedChannels,
        position: state.position,
        reorderJoinedChannels: state.reorderJoinedChannels,
      })),
    );
  const { addFeedChannel, setFeedTab } = useFeedStore();
  const suppressClickRef = useRef(false);

  const sortableIds = useMemo(
    () => joinedChannels?.map((channel) => channel.id) ?? [],
    [joinedChannels],
  );

  const reorderSensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  const handleChannelClick = useCallback(
    (channel: ChannelPreview) => {
      if (suppressClickRef.current) return;

      if (!useFeedStore.getState().feedChannels.some((c) => c.slug === channel.slug)) {
        addFeedChannel(channel, true, true);
      } else if (channel.slug !== useFeedStore.getState().feedTab) {
        setFeedTab(channel.slug, true);
      }
      if (tab !== SideBarTab.FEED) {
        handleTabChange(SideBarTab.FEED, true);
      }
    },
    [tab, handleTabChange, addFeedChannel, setFeedTab],
  );

  const clearSuppressedClick = () => {
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
  };

  const handleDragStart = (_event: DragStartEvent) => {
    suppressClickRef.current = true;
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      reorderJoinedChannels(String(active.id), String(over.id), true);
    }

    clearSuppressedClick();
  };

  const handleDragCancel = (_event: DragCancelEvent) => {
    clearSuppressedClick();
  };

  return (
    <div className="min-h-0 flex-1 self-stretch">
      <DragScrollY
        showScrollbar={false}
        className="h-full"
        containerClassName="gap-2 items-center"
      >
        <DndContext
          sensors={reorderSensors}
          collisionDetection={closestCenter}
          autoScroll={false}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
          modifiers={[restrictToVerticalAxis]}
        >
          <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
            {joinedChannels?.map((channel) => (
              <SortableJoinedChannel
                key={channel.id}
                channel={channel}
                position={position}
                onClick={handleChannelClick}
              />
            ))}
          </SortableContext>
        </DndContext>
      </DragScrollY>
    </div>
  );
}
