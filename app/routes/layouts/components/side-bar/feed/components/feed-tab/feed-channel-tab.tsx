import { XIcon } from 'lucide-react';
import { useMemo } from 'react';

import type { ChannelPreview } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { TabsTrigger } from '~/components/ui/tabs';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';

interface Props {
  channel: ChannelPreview;
  language: string;
  onRemove: (channelId: string, channelSlug: string) => void;
  className?: string;
  style?: React.CSSProperties;
  triggerRef?: React.Ref<HTMLButtonElement>;
  dragHandleRef?: React.Ref<HTMLDivElement>;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  isDragging?: boolean;
}

export default function FeedChannelTab({
  channel,
  language,
  onRemove,
  className,
  style,
  triggerRef,
  dragHandleRef,
  dragHandleProps,
  isDragging,
}: Props) {
  const isDesktop = useDesktopQuery();

  const content = useMemo(
    () => (
      <>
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
            className="mr-1.25 size-5 rounded-md @sm:mr-1.5 @md:mr-1.75 @lg:mr-2"
          />
        )}
        <span className="grow truncate text-left">
          {channel.i18n?.name?.[language] || channel.name}
        </span>
        <aside
          className={cn(
            'right-0',
            isDesktop ? 'top-1/2 translate-y-[-50%]' : 'ml-1 pr-1',
          )}
        >
          <Button
            variant="ghost"
            size="icon"
            className="mt-0.5 size-4! text-muted-foreground md:size-4.5! [&_svg:not([class*='size-'])]:size-3.5! @md:[&_svg:not([class*='size-'])]:size-3.75!"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemove(channel.id, channel.slug);
            }}
          >
            <XIcon className="size-3.25" />
          </Button>
        </aside>
      </>
    ),
    [channel, language, onRemove, isDesktop],
  );

  return (
    <TabsTrigger
      ref={triggerRef}
      style={style}
      value={channel.slug}
      className={cn(
        'relative h-12 shrink-0 pr-0 pl-1.25 data-active:text-primary @sm:pl-2.25 @md:pl-2.75 @lg:pl-3.25 dark:data-active:text-primary/80',
        isDesktop && 'hover-visible-aside',
        isDragging && 'z-10 opacity-50',
        className,
      )}
    >
      {dragHandleProps ? (
        <div
          role="button"
          tabIndex={0}
          className="flex max-w-40 touch-pan-x items-center pr-4.5 @sm:pr-4.75 @md:pr-5 @lg:pr-5.25"
          ref={dragHandleRef}
          {...dragHandleProps}
          onMouseDown={(e) => {
            dragHandleProps.onMouseDown?.(e);
            e.stopPropagation();
          }}
          onTouchStart={(e) => {
            dragHandleProps.onTouchStart?.(e);
            e.stopPropagation();
          }}
        >
          {content}
        </div>
      ) : (
        <div className="flex max-w-40 min-w-30 items-center">{content}</div>
      )}
    </TabsTrigger>
  );
}
