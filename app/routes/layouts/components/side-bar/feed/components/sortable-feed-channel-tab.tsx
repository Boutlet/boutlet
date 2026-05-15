import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { XIcon } from 'lucide-react';

import type { ChannelData } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { TabsTrigger } from '~/components/ui/tabs';
import { cn } from '~/lib/utils';

interface Props {
  channel: ChannelData;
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
    <TabsTrigger
      ref={setNodeRef}
      style={style}
      value={channel.slug}
      className={cn(
        'relative h-12 shrink-0 px-2 data-active:text-primary dark:data-active:text-primary/80',
        isDragging && 'z-10 opacity-50',
      )}
    >
      <div
        role="button"
        tabIndex={0}
        className="flex max-w-40 min-w-30 touch-pan-x items-center"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        {channel.currentAvatar?.renderCache && (
          <Avatar
            src={
              (channel.currentAvatar?.renderCache as any)?.derivatives?.sm?.url ||
              (channel.currentAvatar?.renderCache as any)?.original?.url
            }
            fallback={
              (channel.currentAvatar?.renderCache as any)?.original?.blurhash ? (
                <AvatarBlurhash
                  hash={(channel.currentAvatar.renderCache as any).original.blurhash}
                />
              ) : (
                channel.name.substring(0, 2)
              )
            }
            className="mr-2 size-5 rounded-md"
          />
        )}
        <span className="grow truncate text-left">
          {channel.i18n?.name?.[language] || channel.name}
        </span>
        <Button
          variant="ghost"
          size="icon-xs-fit"
          className="ml-1.5 text-muted-foreground"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(channel.id, channel.slug);
          }}
        >
          <XIcon className="size-3.25" />
        </Button>
      </div>
    </TabsTrigger>
  );
}
