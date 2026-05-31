import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, type Transition } from 'motion/react';
import { useMemo } from 'react';

import type { ChannelPreview } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';

const indicatorTransition: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 40,
};

interface Props {
  channel: ChannelPreview;
  hovered: boolean;
  active: boolean;
  onClick: (channel: ChannelPreview) => void;
  onHover: (id: string) => void;
}

export default function SortableJoinedChannel({
  channel,
  hovered,
  active,
  onClick,
  onHover,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: channel.id,
    });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const [language] = useLanguage();
  const name = useMemo(() => {
    return channel?.i18n?.name?.[language] || channel?.name || '';
  }, [channel, language]);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('w-full touch-pan-x', isDragging && 'z-10 opacity-50')}
      data-drag-scroll-ignore="true"
      {...listeners}
    >
      <button
        {...attributes}
        onClick={() => onClick(channel)}
        onMouseEnter={() => onHover(channel.id)}
        className={cn(
          'relative flex h-13 w-full grow cursor-pointer items-center gap-2.75 pr-4 pl-6.5 text-foreground/50 transition-colors duration-200 select-none',
          {
            'text-foreground/90 dark:text-foreground/90': hovered,
            'text-foreground dark:text-foreground': active,
          },
        )}
      >
        {hovered && (
          <motion.div
            layoutId="indicator"
            className="absolute inset-1.5 rounded-md bg-accent/80 dark:bg-accent/40"
            transition={indicatorTransition}
          />
        )}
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
          className="z-10 size-6.5 rounded-md text-xs"
        />
        <span className="relative z-10 truncate text-sm font-normal">{name}</span>
      </button>
    </div>
  );
}
