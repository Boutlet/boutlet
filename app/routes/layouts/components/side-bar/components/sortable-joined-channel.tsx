import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import type { ChannelPreview } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { cn } from '~/lib/utils';
import { SideBarPosition } from '~/stores/use-side-bar-store';

interface Props {
  channel: ChannelPreview;
  position: SideBarPosition | null;
  onClick: (channel: ChannelPreview) => void;
}

export default function SortableJoinedChannel({ channel, position, onClick }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: channel.id,
    });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('touch-pan-x', isDragging && 'z-10 opacity-50')}
      data-drag-scroll-ignore="true"
      {...listeners}
    >
      <Tooltip>
        <TooltipTrigger
          render={(props) => (
            <Button
              {...attributes}
              {...props}
              variant="ghost"
              className="size-10 gap-1.75 text-sm tracking-tight text-accent-foreground/80 hover:text-accent-foreground"
              onClick={() => onClick(channel)}
            >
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
                className="size-6.5 rounded-md text-xs"
              />
            </Button>
          )}
        />
        <TooltipContent
          side={position === SideBarPosition.RIGHT ? 'left' : 'right'}
          className="text-sm font-medium"
        >
          {channel.name}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
