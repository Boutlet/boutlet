import { Loader } from 'lucide-react';
import { useState } from 'react';

import type { ChannelMemberDetails } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import {
  channelMemberJoinRequestApprove,
  channelMemberJoinRequestReject,
} from '~/lib/api/channels/channel-members.api';
import { cn, debounce } from '~/lib/utils';

import useChannelMembersLoaderData from '../../hooks/use-channel-members-loader-data';

interface Props {
  member: ChannelMemberDetails;
  className?: string;
}

export default function ChannelMemberPendingActions({ member, className }: Props) {
  const { user } = useRootLoaderData();
  const { t, channel } = useChannelMembersLoaderData();

  const [optimisticResolution, setOptimisticResolution] = useState<
    'approved' | 'rejected' | null
  >(null);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const isActionDisabled = isApproving || isRejecting || optimisticResolution !== null;
  const toast = useToast();

  const handleApprove = debounce(() => {
    if (isActionDisabled || !user) return;
    setIsApproving(true);
    channelMemberJoinRequestApprove(channel.id, member.id)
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
    if (isActionDisabled || !user) return;
    setIsRejecting(true);
    channelMemberJoinRequestReject(channel.id, member.id)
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

  return (
    <div className={cn('flex gap-1.5', className)}>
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
        {optimisticResolution === 'rejected' ? t.words.rejected : t.words.reject}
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
        {optimisticResolution === 'approved'
          ? t.words.approved
          : t.words.approveJoinRequest}
      </Button>
    </div>
  );
}
