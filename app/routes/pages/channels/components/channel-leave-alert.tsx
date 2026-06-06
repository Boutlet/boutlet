import { Loader } from 'lucide-react';
import { useState } from 'react';

import type { ChannelData, ChannelMemberPreview } from '~/common/types/data.types';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { channelMemberLeave } from '~/lib/api/channels/channel-members.api';
import { debounce, interpolate } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel: ChannelData;
  onMemberUpdate?: (member: ChannelMemberPreview) => void;
}

export default function ChannelLeaveAlert({
  open,
  onOpenChange,
  channel,
  onMemberUpdate,
}: Props) {
  const { t, user } = useRootLoaderData();
  const toast = useToast();
  const { removeJoinedChannel } = useSideMenuStore();
  const { removeJoinedChannel: removeJoinedChannelSideBar } = useSideBarStore();

  const [isFetching, setIsFetching] = useState(false);
  const leaveChannel = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    channelMemberLeave(channel.id)
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data.error.message || 'Failed to leave channel',
            type: 'error',
          });
          return;
        }
        onMemberUpdate?.({
          role: data.role,
          status: data.status,
          joinedAt: data.joinedAt,
        });
        removeJoinedChannel({
          id: channel.id,
          slug: channel.slug,
          name: channel.name,
          lang: channel.lang,
          i18n: channel.i18n,
          currentAvatar: channel.currentAvatar,
          status: channel.status,
          channelMemberId: null,
          sortOrder: null,
        });
        removeJoinedChannelSideBar({
          id: channel.id,
          slug: channel.slug,
          name: channel.name,
          lang: channel.lang,
          i18n: channel.i18n,
          currentAvatar: channel.currentAvatar,
          status: channel.status,
          channelMemberId: null,
          sortOrder: null,
        });
        onOpenChange(false);
        toast.add({
          title: t.sideMenu.channelMenu.leaveChannelSuccess,
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);
  const handleLeaveChannel = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !channel) return;
    leaveChannel();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t.sideMenu.channelMenu.leaveChannelConfirm}
          </AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {interpolate(t.sideMenu.channelMenu.leaveChannelDescription, {
                channelName: channel.name,
              })}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button
                {...props}
                size="md"
                variant="outline"
                disabled={isFetching}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenChange(false);
                }}
              >
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="destructive"
            onClick={(e) => {
              e.stopPropagation();
              handleLeaveChannel(e);
            }}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.words.leave}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
