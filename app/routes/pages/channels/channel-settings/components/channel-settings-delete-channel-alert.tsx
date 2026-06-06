import { Loader } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useRevalidator } from 'react-router';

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
import { Input } from '~/components/ui/input';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { channelDelete } from '~/lib/api/channels/channel.api';
import { debounce, interpolate } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import useChannelSettingsLoaderData from '../../hooks/use-channel-settings-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChannelSettingsDeleteChannelAlert({ open, onOpenChange }: Props) {
  const { user } = useRootLoaderData();
  const { t, channel } = useChannelSettingsLoaderData();
  const toast = useToast();
  const { removeJoinedChannel } = useSideMenuStore();
  const { removeJoinedChannel: removeJoinedChannelSideBar } = useSideBarStore();

  const [deleteChannelName, setDeleteChannelName] = useState('');
  const disabled = deleteChannelName !== channel.name;

  const { revalidate } = useRevalidator();
  const [isFetching, setIsFetching] = useState(false);
  const deleteChannel = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    channelDelete(channel.id, deleteChannelName)
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data?.error?.message || 'Failed to delete channel',
            type: 'error',
          });
          return;
        }
        if (data.outcome === 'deleted') {
          removeJoinedChannel({
            id: channel.id,
            slug: channel.slug,
            name: channel.name,
            lang: channel.lang,
            i18n: channel.i18n,
            currentAvatar: channel.currentAvatar as any,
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
            currentAvatar: channel.currentAvatar as any,
            status: channel.status,
            channelMemberId: null,
            sortOrder: null,
          });
          toast.add({
            title: t.settings.advanced.deleteChannel.success,
            type: 'success',
          });
        } else if (data.outcome === 'deletion-requested') {
          toast.add({
            title: t.settings.advanced.deleteChannel.requested,
            description: t.settings.advanced.deleteChannel.requestedDescription,
            type: 'info',
          });
        }
        onOpenChange(false);
        revalidate();
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);
  const handleDeleteChannel = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || disabled) return;
    deleteChannel();
  };

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDeleteChannelName('');
    }
  }, [open]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.settings.advanced.deleteChannel.title}</AlertDialogTitle>
          <AlertDialogDescription className="mt-3 space-y-0.5">
            <p className="font-bold">{t.settings.advanced.deleteChannel.description1}</p>
            <p>{t.settings.advanced.deleteChannel.description2}</p>
            <p>
              {interpolate(t.settings.advanced.deleteChannel.description3, {
                channelName: channel.name,
              })}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div>
          <Input
            value={deleteChannelName}
            onChange={(e) => setDeleteChannelName(e.target.value)}
            placeholder={t.settings.advanced.deleteChannel.inputPlaceholder}
          />
        </div>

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
              handleDeleteChannel(e);
            }}
            disabled={isFetching || disabled}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.settings.advanced.deleteChannel.action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
