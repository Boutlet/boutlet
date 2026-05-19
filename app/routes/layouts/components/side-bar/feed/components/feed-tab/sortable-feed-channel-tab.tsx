import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import type { ChannelPreview } from '~/common/types/data.types';

import FeedChannelTab from './feed-channel-tab';

interface Props {
  channel: ChannelPreview;
  language: string;
  onRemove: (channelId: string, channelSlug: string) => void;
}

export default function SortableFeedChannelTab({ channel, language, onRemove }: Props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: channel.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <FeedChannelTab
      channel={channel}
      language={language}
      onRemove={onRemove}
      triggerRef={setNodeRef}
      style={style}
      isDragging={isDragging}
      dragHandleRef={setActivatorNodeRef}
      dragHandleProps={{ ...attributes, ...listeners }}
    />
  );
}
