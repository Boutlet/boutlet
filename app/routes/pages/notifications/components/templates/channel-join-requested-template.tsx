import { Loader } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import type { SafeNotification } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import {
  channelMemberJoinRequestApprove,
  channelMemberJoinRequestReject,
} from '~/lib/api/channels/channel-members.api';
import { debounce } from '~/lib/utils';
import {
  NotificationChannelAvatar,
  NotificationUserAvatar,
} from '~/routes/layouts/components/side-bar/notification/components/notification-avatars';
import NotificationTextButton from '~/routes/layouts/components/side-bar/notification/components/notification-text-button';
import NotificationTimeAgo from '~/routes/layouts/components/side-bar/notification/components/notification-time-ago';
import type { ChannelJoinRequestedTemplateData } from '~/routes/layouts/components/side-bar/notification/components/types/template.types';

interface Props {
  notification: SafeNotification;
  language: string;
}

function getServerResolvedStatus(
  resolution: ChannelJoinRequestedTemplateData['resolution'],
): 'approved' | 'rejected' | null {
  return resolution.status === 'pending' ? null : resolution.status;
}

export default function ChannelJoinRequestedTemplate({ notification, language }: Props) {
  const { t } = useRootLoaderData();
  const toast = useToast();
  const templateData = notification.templateData as ChannelJoinRequestedTemplateData;
  const isOptimisticUpdate = useRef(templateData.resolution.status === 'pending');

  const channelId = templateData.channel.id;
  const memberId = templateData.member.id;

  const serverResolvedStatus = getServerResolvedStatus(templateData.resolution);

  const [optimisticResolution, setOptimisticResolution] = useState<
    'approved' | 'rejected' | null
  >(null);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);

  useEffect(() => {
    if (serverResolvedStatus) {
      setOptimisticResolution(null);
    }
  }, [serverResolvedStatus]);

  const resolvedStatus = serverResolvedStatus ?? optimisticResolution;
  const isPending = resolvedStatus === null;
  const isActionDisabled = isApproving || isRejecting || !isPending;

  const navigate = useNavigate();
  const handleClick = () => {
    navigate(`/channels/${templateData.channel.slug}`);
  };

  const handleApprove = debounce(() => {
    if (isApproving || isRejecting || !isPending) return;
    setIsApproving(true);
    channelMemberJoinRequestApprove(channelId, memberId)
      .then(({ ok, data }) => {
        if (ok === false) {
          throw new Error(data?.error?.message || 'Failed to approve join request');
        }
        setOptimisticResolution('approved');
        toast.add({
          title: t.sideMenu.notificationMenu.joinRequestApproved,
          type: 'success',
        });
      })
      .catch((error) => {
        toast.add({
          title: 'Failed to approve join request',
          description: error?.message || t.toastMessages.tryAgain,
          type: 'error',
        });
      })
      .finally(() => {
        setIsApproving(false);
      });
  }, 200);

  const handleReject = debounce(() => {
    if (isApproving || isRejecting || !isPending) return;
    setIsRejecting(true);
    channelMemberJoinRequestReject(channelId, memberId)
      .then(({ ok, data }) => {
        if (ok === false) {
          throw new Error(data?.error?.message || 'Failed to refuse join request');
        }
        setOptimisticResolution('rejected');
        toast.add({
          title: t.sideMenu.notificationMenu.joinRequestRejected,
          type: 'success',
        });
      })
      .catch((error) => {
        toast.add({
          title: 'Failed to refuse join request',
          description: error?.message || t.toastMessages.tryAgain,
          type: 'error',
        });
      })
      .finally(() => {
        setIsRejecting(false);
      });
  }, 200);

  const headerCopy = useMemo(() => {
    switch (language) {
      case 'en':
      case 'ja':
      case 'ko':
      default:
        return (
          <p className="line-clamp-3 space-x-1 text-[15px]">
            <NotificationTextButton
              text={templateData.channel.name}
              onClick={handleClick}
            />
            <span className="text-foreground/80">
              {t.sideBar.notifications.templates.channelJoinRequested}
            </span>
          </p>
        );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notification, language]);

  return (
    <div className="flex items-start gap-3 @md:gap-3.5 @lg:gap-4">
      <NotificationChannelAvatar channel={notification.channel} onClick={handleClick} />
      <div className="flex min-w-0 flex-1 justify-between gap-2 @md:gap-3 @lg:gap-4">
        <div className="flex w-full min-w-0 flex-col gap-2">
          {headerCopy}
          <div className="flex min-w-0 items-center justify-between gap-1">
            <div className="flex flex-1 items-center gap-2 truncate">
              <NotificationUserAvatar
                user={templateData.actor as any}
                className="size-7 rounded-md text-[12px] tracking-tight"
              />
              <span className="font-semibold text-foreground">
                {templateData.actor.displayName}
              </span>
            </div>

            <div className="mt-1 flex shrink-0 gap-1.5">
              {isOptimisticUpdate.current ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="px-3 text-foreground/90"
                    disabled={isActionDisabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReject();
                    }}
                  >
                    {isRejecting && <Loader className="animate-spin" />}
                    {resolvedStatus === 'rejected' ? t.words.rejected : t.words.reject}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="px-3 text-foreground/90"
                    disabled={isActionDisabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleApprove();
                    }}
                  >
                    {isApproving && <Loader className="animate-spin" />}
                    {resolvedStatus === 'approved'
                      ? t.words.approved
                      : t.words.approveJoinRequest}
                  </Button>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {resolvedStatus === 'rejected' ? t.words.rejected : t.words.approved}
                </p>
              )}
            </div>
          </div>
        </div>
        <NotificationTimeAgo
          date={notification.createdAt}
          language={language}
          className="min-w-15 text-right"
        />
      </div>
    </div>
  );
}
