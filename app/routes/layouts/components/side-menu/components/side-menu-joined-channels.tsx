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
import { useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { DragScrollY } from '~/components/ui/drag-scroll';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import SortableJoinedChannel from './sortable-joined-channel';

export default function SideMenuJoinedChannels() {
  const { joinedChannels, reorderJoinedChannels } = useSideMenuStore(
    useShallow((state) => ({
      joinedChannels: state.joinedChannels,
      reorderJoinedChannels: state.reorderJoinedChannels,
    })),
  );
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

  const [hoverId, setHoverId] = useState<string | null>(null);
  const handleHover = (id: string) => {
    setHoverId(id);
  };
  const handleLeave = () => {
    setHoverId(null);
  };

  return (
    <DragScrollY
      showScrollbar={false}
      className="max-h-[calc(100vh-460px)]"
      containerClassName="gap-0 items-start pb-1"
      onMouseLeave={handleLeave}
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
              onClick={() => null}
              hovered={hoverId === channel.id}
              active={false}
              onHover={handleHover}
            />
          ))}
        </SortableContext>
      </DndContext>
    </DragScrollY>
  );
}
