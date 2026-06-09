import { startTransition } from 'react';
import { FiTrendingUp } from 'react-icons/fi';

import type { ChannelData } from '~/common/types/data.types';
import { useLanguage } from '~/hooks/use-language';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

const CHANNELS_LIMIT = 5;

interface Props {
  channels: ChannelData[];
  onClose: () => void;
}

export default function MobileTrendingChannels({ channels, onClose }: Props) {
  const [language] = useLanguage();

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

  return (
    <div>
      <div className="flex flex-col gap-0">
        {channels.slice(0, CHANNELS_LIMIT).map((channel) => (
          <button
            key={channel.id}
            className="cursor-pointer rounded-xl px-3 py-3 transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/40"
            onClick={() => handleClick(channel)}
          >
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-xl bg-muted/40">
                <FiTrendingUp className="size-4 text-muted-foreground/90" />
              </div>
              <p className="truncate overflow-hidden text-base leading-none font-medium whitespace-nowrap text-foreground/90">
                {channel.i18n?.name?.[language] || channel.name}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
