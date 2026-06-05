import { Loader } from 'lucide-react';
import { useState } from 'react';

import type { ChannelMemberDetails } from '~/common/types/data.types';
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
import { channelMemberUnban } from '~/lib/api/channels/channel-members.api';
import { debounce, interpolate } from '~/lib/utils';

import useChannelMembersLoaderData from '../../hooks/use-channel-members-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: ChannelMemberDetails;
  onMemberUnban: (member: ChannelMemberDetails) => void;
}

export default function ChannelMemberUnbanAlert({
  open,
  onOpenChange,
  member,
  onMemberUnban,
}: Props) {
  const { user } = useRootLoaderData();
  const { t } = useChannelMembersLoaderData();
  const toast = useToast();

  const [isFetching, setIsFetching] = useState(false);
  const unbanMember = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    channelMemberUnban(member.channel.id, member.id)
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data.error.message || 'Failed to unban member',
            type: 'error',
          });
          return;
        }
        onMemberUnban(member);
        onOpenChange(false);
        toast.add({
          title: interpolate(t.members.memberMore.unbanMember.success, {
            memberName: member.user.displayName,
          }),
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);
  const handleUnbanChannel = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !member) return;
    unbanMember();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {interpolate(t.members.memberMore.unbanMember.title, {
              memberName: member.user.displayName,
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {t.members.memberMore.unbanMember.description}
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
              handleUnbanChannel(e);
            }}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.members.memberMore.unbanMember.action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
