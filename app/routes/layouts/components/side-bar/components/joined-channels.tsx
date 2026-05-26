import { useCallback } from 'react';

import type { ChannelPreview } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { DragScrollY } from '~/components/ui/drag-scroll';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useFeedStore } from '~/stores/use-feed-store';
import {
  SideBarPosition,
  SideBarTab,
  useSideBarStore,
} from '~/stores/use-side-bar-store';

export default function JoinedChannels() {
  const { tab, handleTabChange, joinedChannels, position } = useSideBarStore();
  const { addFeedChannel, setFeedTab } = useFeedStore();
  const handleChannelClick = useCallback(
    (channel: ChannelPreview) => {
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

  return (
    <div className="min-h-0 flex-1 self-stretch">
      <DragScrollY
        showScrollbar={false}
        className="h-full"
        containerClassName="gap-2 items-center"
      >
        {joinedChannels?.map((channel) => (
          <Tooltip key={channel.id}>
            <TooltipTrigger
              render={(props) => (
                <Button
                  {...props}
                  variant="ghost"
                  className="size-10 gap-1.75 text-sm tracking-tight text-accent-foreground/80 hover:text-accent-foreground"
                  onClick={() => handleChannelClick(channel)}
                >
                  <Avatar
                    src={
                      (channel.currentAvatar?.renderCache as any)?.derivatives?.sm?.url ||
                      (channel.currentAvatar?.renderCache as any)?.original?.url
                    }
                    fallback={
                      (channel.currentAvatar?.renderCache as any)?.original?.blurhash ? (
                        <AvatarBlurhash
                          hash={
                            (channel.currentAvatar.renderCache as any).original.blurhash
                          }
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
        ))}
      </DragScrollY>
    </div>
  );
}
