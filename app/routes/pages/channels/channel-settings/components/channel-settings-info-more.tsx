import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { IoIosMore } from 'react-icons/io';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import useChannelSettingsLoaderData from '../../hooks/use-channel-settings-loader-data';
import ChannelSettingsRemoveAvatarAlert from './channel-settings-remove-avatar-alert';
import ChannelSettingsRemoveCoverAlert from './channel-settings-remove-cover-alert';

interface Props {
  variant?: 'ghost' | 'outline';
  className?: string;
  iconClassName?: string;
}

export default function ChannelSettingsInfoMore({
  variant = 'outline',
  className,
  iconClassName,
}: Props) {
  const { user } = useRootLoaderData();
  const { t } = useChannelSettingsLoaderData();

  const [openRemoveAvatarAlert, setOpenRemoveAvatarAlert] = useState(false);
  const handleOpenRemoveAvatarAlert = () => {
    if (!user) return;
    setOpenRemoveAvatarAlert(true);
  };

  const [openRemoveCoverAlert, setOpenRemoveCoverAlert] = useState(false);
  const handleOpenRemoveCoverAlert = () => {
    if (!user) return;
    setOpenRemoveCoverAlert(true);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={(props) => (
            <Button
              {...props}
              size="icon"
              variant={variant}
              className={className}
              onClick={(e) => e.stopPropagation()}
            >
              <IoIosMore className={cn('size-4', iconClassName)} />
            </Button>
          )}
        />
        <DropdownMenuContent side="bottom" className="min-w-40">
          <DropdownMenuItem
            className="gap-2.5 text-destructive hover:text-destructive!"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenRemoveAvatarAlert();
            }}
          >
            <Trash2 className="text-destructive" />
            {t.settings.general.images.removeAvatar.menu}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-2.5 text-destructive hover:text-destructive!"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenRemoveCoverAlert();
            }}
          >
            <Trash2 className="text-destructive" />
            {t.settings.general.images.removeCover.menu}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ChannelSettingsRemoveAvatarAlert
        open={openRemoveAvatarAlert}
        onOpenChange={setOpenRemoveAvatarAlert}
      />
      <ChannelSettingsRemoveCoverAlert
        open={openRemoveCoverAlert}
        onOpenChange={setOpenRemoveCoverAlert}
      />
    </>
  );
}
