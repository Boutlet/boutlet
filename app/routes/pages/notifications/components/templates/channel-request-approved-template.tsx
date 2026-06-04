import { useMemo } from 'react';

import type { SafeNotification } from '~/common/types/data.types';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { NotificationChannelAvatar } from '~/routes/layouts/components/side-bar/notification/components/notification-avatars';
import NotificationTextButton from '~/routes/layouts/components/side-bar/notification/components/notification-text-button';
import NotificationTimeAgo from '~/routes/layouts/components/side-bar/notification/components/notification-time-ago';
import type { ChannelRequestApprovedTemplateData } from '~/routes/layouts/components/side-bar/notification/components/types/template.types';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

interface Props {
  notification: SafeNotification;
  language: string;
}

export default function ChannelRequestApprovedTemplate({
  notification,
  language,
}: Props) {
  const { t } = useRootLoaderData();
  const templateData = notification.templateData as ChannelRequestApprovedTemplateData;

  const { handleTabChange } = useSideBarStore();
  const { feedChannels, addFeedChannel, setFeedTab } = useFeedStore();
  const handleClick = () => {
    if (!feedChannels.some((channel) => channel.id === channel.id)) {
      addFeedChannel(templateData.channel as any, true, true);
    }
    setFeedTab(templateData.channel.slug, true);
    handleTabChange(SideBarTab.FEED, true);
  };

  return (
    <div className="flex items-start gap-3 @md:gap-3.5 @lg:gap-4">
      <NotificationChannelAvatar channel={notification.channel} onClick={handleClick} />
      <div className="flex flex-1 justify-between gap-2 @md:gap-3 @lg:gap-4">
        <p className="line-clamp-3 space-x-1 text-[15px]">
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
                    <span className="text-foreground/80">
                      {t.sideBar.notifications.templates.channelJoinRequestApproved}
                    </span>
                  </>
                );
            }
            // eslint-disable-next-line react-hooks/exhaustive-deps
          }, [notification, language])}
        </p>
        <NotificationTimeAgo date={notification.createdAt} language={language} />
      </div>
    </div>
  );
}
