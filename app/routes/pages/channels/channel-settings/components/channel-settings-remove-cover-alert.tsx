import { Loader } from 'lucide-react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { channelUpdate } from '~/lib/api/channels/channel.api';
import { debounce } from '~/lib/utils';

import useChannelSettingsLoaderData from '../../hooks/use-channel-settings-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChannelSettingsRemoveCoverAlert({ open, onOpenChange }: Props) {
  const { user } = useRootLoaderData();
  const { t, channel } = useChannelSettingsLoaderData();
  const toast = useToast();

  const { revalidate } = useRevalidator();
  const [isFetching, setIsFetching] = useState(false);
  const removeCover = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    channelUpdate({ channelId: channel.id, coverFileId: null })
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data?.error?.message || 'Failed to remove cover',
            type: 'error',
          });
          return;
        }
        onOpenChange(false);
        toast.add({
          title: t.settings.general.images.removeCover.success,
          type: 'success',
        });
        revalidate();
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);
  const handleRemoveCover = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    removeCover();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t.settings.general.images.removeCover.title}
          </AlertDialogTitle>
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
              handleRemoveCover(e);
            }}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.settings.general.images.removeCover.action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
