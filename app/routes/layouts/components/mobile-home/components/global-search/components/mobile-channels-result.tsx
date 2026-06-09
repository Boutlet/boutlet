import { startTransition, useState } from 'react';

import type { ChannelData } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import { ChevronDownIcon } from './chevron-icon';

const SHOW_CHANNELS_LIMIT = 3;

interface Props {
  channels: ChannelData[];
  isMore: boolean;
  onClose: () => void;
}

export default function MobileChannelsResult({ channels, isMore, onClose }: Props) {
  const { t } = useRootLoaderData();
  const { tab, handleTabChange } = useSideBarStore();
  const { feedChannels, addFeedChannel, feedTab, setFeedTab, post, setPost } =
    useFeedStore();
  const handleClick = (channel: ChannelData) => {
    if (!feedChannels.some((c) => c.slug === channel.slug)) {
      addFeedChannel(channel as any);
    }
    if (feedTab !== channel.slug) {
      setFeedTab(channel.slug, false);
    }
    if (post) {
      setPost(null);
    }
    startTransition(() => {
      if (tab !== SideBarTab.FEED) {
        requestAnimationFrame(() => {
          handleTabChange(SideBarTab.FEED, true);
        });
      }
      onClose();
    });
  };
  const [open, setOpen] = useState(false);
  const showChevron = channels.length > SHOW_CHANNELS_LIMIT;

  return (
    <div className="space-y-1">
      <button
        className="flex items-center justify-between gap-1.5 px-3 py-0.5 text-left"
        onClick={() => setOpen(!open)}
      >
        <h4 className="text-sm text-muted-foreground/90">
          <span>{t.header.globalSearch.channelsResults}</span>
          <span className="relative bottom-px ml-1 text-[13px]">
            (<span>{channels.length}</span>
            {isMore ? <span className="ml-px">+</span> : ''})
          </span>
        </h4>
        {showChevron && (
          <ChevronDownIcon isOpen={open} className="size-3.75 text-muted-foreground/80" />
        )}
      </button>
      <div className="flex flex-col gap-0">
        {channels.slice(0, open ? undefined : SHOW_CHANNELS_LIMIT).map((channel) => (
          <button
            key={channel.id}
            className="cursor-pointer rounded-xl px-3 py-3 transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/40"
            onClick={() => handleClick(channel)}
          >
            <div className="flex items-center gap-3">
              <Avatar
                src={
                  channel.currentAvatar?.renderCache?.derivatives?.md?.url ||
                  channel.currentAvatar?.renderCache?.original?.url
                }
                fallback={
                  channel.currentAvatar?.renderCache?.original?.blurhash ? (
                    <AvatarBlurhash
                      hash={channel.currentAvatar.renderCache.original.blurhash}
                    />
                  ) : (
                    channel.name.substring(0, 2)
                  )
                }
                className="size-9 rounded-xl"
              />
              <p className="truncate overflow-hidden text-base leading-none font-medium whitespace-nowrap">
                {channel.name}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
