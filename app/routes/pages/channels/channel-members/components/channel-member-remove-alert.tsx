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
import { channelMemberRemove } from '~/lib/api/channels/channel-members.api';
import { debounce, interpolate } from '~/lib/utils';

import useChannelMembersLoaderData from '../../hooks/use-channel-members-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: ChannelMemberDetails;
  onMemberRemove: (member: ChannelMemberDetails) => void;
}

export default function ChannelMemberRemoveAlert({
  open,
  onOpenChange,
  member,
  onMemberRemove,
}: Props) {
  const { user } = useRootLoaderData();
  const { t } = useChannelMembersLoaderData();
  const toast = useToast();

  const [isFetching, setIsFetching] = useState(false);
  const removeMember = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    channelMemberRemove(member.channel.id, member.id)
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data.error.message || 'Failed to remove member',
            type: 'error',
          });
          return;
        }
        onMemberRemove(member);
        onOpenChange(false);
        toast.add({
          title: interpolate(t.members.memberMore.removeMember.success, {
            memberName: member.user.displayName,
          }),
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);
  const handleRemoveChannel = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !member) return;
    removeMember();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {interpolate(t.members.memberMore.removeMember.title, {
              memberName: member.user.displayName,
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {t.members.memberMore.removeMember.description}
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
              handleRemoveChannel(e);
            }}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.members.memberMore.removeMember.action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
