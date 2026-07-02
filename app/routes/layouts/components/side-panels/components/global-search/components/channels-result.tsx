import { useState } from 'react';
import { useNavigate } from 'react-router';

import type { ChannelData } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import useRootLoaderData from '~/hooks/use-root-loader-data';

import { ChevronDownIcon } from './chevron-icon';

const SHOW_CHANNELS_LIMIT = 3;

interface Props {
  channels: ChannelData[];
  isMore: boolean;
  onClose: () => void;
}

export default function ChannelsResult({ channels, isMore, onClose }: Props) {
  const { t } = useRootLoaderData();
  const navigate = useNavigate();
  const handleClick = (channel: ChannelData) => {
    navigate(`/channels/${channel.slug}`);
    onClose();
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
            className="w-full min-w-0 cursor-pointer rounded-xl px-3 py-3 transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/40"
            onClick={() => handleClick(channel)}
          >
            <div className="flex min-w-0 items-center gap-3">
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
                className="size-9 shrink-0 rounded-xl"
              />
              <p className="min-w-0 flex-1 truncate text-left text-base leading-none font-medium">
                {channel.name}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
