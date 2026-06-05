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
import { channelMemberBan } from '~/lib/api/channels/channel-members.api';
import { debounce, interpolate } from '~/lib/utils';

import useChannelMembersLoaderData from '../../hooks/use-channel-members-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: ChannelMemberDetails;
  onMemberBan: (member: ChannelMemberDetails) => void;
}

export default function ChannelMemberBanAlert({
  open,
  onOpenChange,
  member,
  onMemberBan,
}: Props) {
  const { user } = useRootLoaderData();
  const { t } = useChannelMembersLoaderData();
  const toast = useToast();

  const [isFetching, setIsFetching] = useState(false);
  const banMember = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    channelMemberBan(member.channel.id, member.id)
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data.error.message || 'Failed to ban member',
            type: 'error',
          });
          return;
        }
        onMemberBan(member);
        onOpenChange(false);
        toast.add({
          title: interpolate(t.members.memberMore.banMember.success, {
            memberName: member.user.displayName,
          }),
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);
  const handleBanChannel = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !member) return;
    banMember();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {interpolate(t.members.memberMore.banMember.title, {
              memberName: member.user.displayName,
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {t.members.memberMore.banMember.description}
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
              handleBanChannel(e);
            }}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.members.memberMore.banMember.action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
