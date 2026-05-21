import { useMemo } from 'react';

import type { SafeNotification } from '~/common/types/data.types';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import { NotificationChannelAvatar } from '../notification-avatars';
import NotificationTextButton from '../notification-text-button';
import NotificationTimeAgo from '../notification-time-ago';

type ChannelCreatedTemplateData = {
  channel: {
    id: string;
    name: string;
    slug: string;
  };
};

interface Props {
  notification: SafeNotification;
  language: string;
}

export default function ChannelCreatedTemplate({ notification, language }: Props) {
  const { t } = useRootLoaderData();
  const templateData = notification.templateData as ChannelCreatedTemplateData;
  const channel = notification.channel;

  const { handleTabChange } = useSideBarStore();
  const { feedChannels, addFeedChannel, setFeedTab } = useFeedStore();
  const handleClick = () => {
    if (!feedChannels.some((channel) => channel.id === channel.id)) {
      addFeedChannel(channel, true, true);
    }
    setFeedTab(channel.slug, true);
    handleTabChange(SideBarTab.FEED, true);
  };

  return (
    <div className="flex items-start gap-3 @md:gap-3.5 @lg:gap-4">
      <NotificationChannelAvatar channel={notification.channel} onClick={handleClick} />
      <div className="flex flex-1 justify-between gap-2 @md:gap-3 @lg:gap-4">
        <h4 className="line-clamp-3 space-x-1 text-[15px]">
          {useMemo(() => {
            switch (language) {
              case 'en':
              case 'ja':
              case 'ko':
              default:
                return (
                  <>
                    <NotificationTextButton
                      text={templateData.channel.name}
                      onClick={handleClick}
                    />
                    <span className="text-foreground/60">
                      {t.sideBar.notifications.templates.channelCreated}
                    </span>
                  </>
                );
            }
            // eslint-disable-next-line react-hooks/exhaustive-deps
          }, [notification, language])}
        </h4>
        <NotificationTimeAgo date={notification.createdAt} language={language} />
      </div>
    </div>
  );
}
