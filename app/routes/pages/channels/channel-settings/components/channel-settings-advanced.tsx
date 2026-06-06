import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import useChannelSettingsLoaderData from '../../hooks/use-channel-settings-loader-data';
import ChannelSettingsDeleteChannelAlert from './channel-settings-delete-channel-alert';

export default function ChannelSettingsAdvanced() {
  const { t, channel } = useChannelSettingsLoaderData();

  const [deleteChannelAlertOpen, setDeleteChannelAlertOpen] = useState(false);
  const handleOpenDeleteChannelAlert = () => {
    setDeleteChannelAlertOpen(true);
  };

  return (
    <div className="mt-14 px-4">
      <div className="mt-3 flex h-full justify-between gap-4">
        <p className="truncate text-[15px] font-medium text-foreground/90">
          {t.settings.advanced.channelStatus.label}
        </p>
        <div className="flex grow items-center justify-end gap-2">
          <span
            className={cn('inline-block size-1.5 rounded-full outline-2', {
              'bg-positive outline-positive/30': channel.status === 'ACTIVE',
              'bg-negative outline-negative/30': channel.status !== 'ACTIVE',
            })}
          />
          <span className="text-[15px] font-medium text-foreground/70">
            {channel.status === 'ACTIVE'
              ? t.settings.advanced.channelStatus.ACTIVE
              : t.settings.advanced.channelStatus.SUSPENDED}
          </span>
        </div>
      </div>

      {/* 채널 삭제 버튼 */}
      <div className="mt-20 flex justify-end gap-3">
        <Button
          size="lg"
          variant="destructive"
          className="min-w-20 text-sm!"
          onClick={handleOpenDeleteChannelAlert}
        >
          <Trash2 />
          {t.settings.advanced.deleteChannel.menu}
        </Button>
      </div>

      <ChannelSettingsDeleteChannelAlert
        open={deleteChannelAlertOpen}
        onOpenChange={setDeleteChannelAlertOpen}
      />
    </div>
  );
}
