import { useState } from 'react';

import type { UserPreview } from '~/common/types/data.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import { ChevronDownIcon } from './chevron-icon';

const SHOW_USERS_LIMIT = 3;

interface Props {
  users: UserPreview[];
  isMore: boolean;
  onClose: () => void;
}

export default function MobileUsersResult({ users, isMore, onClose }: Props) {
  const { t } = useRootLoaderData();
  const { openUserPostsSheet } = useSideBarStore();
  const handleClick = (user: UserPreview) => {
    openUserPostsSheet(user.handle);
    onClose();
  };

  const [open, setOpen] = useState(false);
  const showChevron = users.length > SHOW_USERS_LIMIT;

  return (
    <div>
      <button
        className="flex items-center justify-between gap-1.5 px-3 py-0.5 text-left"
        onClick={() => setOpen(!open)}
      >
        <h4 className="text-sm text-muted-foreground/90">
          <span>{t.header.globalSearch.usersResults}</span>
          <span className="relative bottom-px ml-1 text-[13px]">
            (<span>{users.length}</span>
            {isMore ? <span className="ml-px">+</span> : ''})
          </span>
        </h4>
        {showChevron && (
          <ChevronDownIcon isOpen={open} className="size-3.75 text-muted-foreground/80" />
        )}
      </button>
      <div className="flex flex-col gap-0">
        {users.slice(0, open ? undefined : SHOW_USERS_LIMIT).map((user) => (
          <button
            key={user.id}
            className="cursor-pointer rounded-xl px-3 py-3 transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/40"
            onClick={() => handleClick(user)}
          >
            <div className="flex items-center gap-3">
              <Avatar
                src={
                  user.currentAvatar?.renderCache?.derivatives?.md?.url ||
                  user.currentAvatar?.renderCache?.original?.url
                }
                fallback={
                  user.currentAvatar?.renderCache?.original?.blurhash ? (
                    <AvatarBlurhash
                      hash={user.currentAvatar.renderCache.original.blurhash}
                    />
                  ) : (
                    <DefaultProfileAvatar
                      handle={user.handle}
                      className="text-muted-foreground/90"
                    />
                  )
                }
                className="size-9 rounded-xl"
              />
              <div className="flex items-baseline gap-1.5">
                <DisplayNameWithIcon
                  displayName={user.displayName}
                  kind={user.kind}
                  containerClassName="shrink-0"
                  className="text-base"
                  iconClassName="size-2.75"
                />
                <p className="text-sm text-muted-foreground/90">@{user.handle}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
