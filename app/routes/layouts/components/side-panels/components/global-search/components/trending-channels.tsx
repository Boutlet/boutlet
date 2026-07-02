import { FiTrendingUp } from 'react-icons/fi';
import { useNavigate } from 'react-router';

import type { ChannelData } from '~/common/types/data.types';
import { useLanguage } from '~/hooks/use-language';

const CHANNELS_LIMIT = 5;

interface Props {
  channels: ChannelData[];
  onClose: () => void;
}

export default function TrendingChannels({ channels, onClose }: Props) {
  const [language] = useLanguage();

  const navigate = useNavigate();
  const handleClick = (channel: ChannelData) => {
    navigate(`/channels/${channel.slug}`);
    onClose();
  };

  return (
    <div>
      <div className="flex flex-col gap-0">
        {channels.slice(0, CHANNELS_LIMIT).map((channel) => (
          <button
            key={channel.id}
            className="w-full min-w-0 cursor-pointer rounded-xl px-3 py-3 transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/40"
            onClick={() => handleClick(channel)}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted/40">
                <FiTrendingUp className="size-4 text-muted-foreground/90" />
              </div>
              <p className="min-w-0 flex-1 truncate text-left text-base leading-none font-medium text-foreground/90">
                {channel.i18n?.name?.[language] || channel.name}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
