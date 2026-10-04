import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { ComposePostButton } from '~/components/domain/post/compose-post-button';
import { WalletIcon } from '~/components/icons';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import type { PublicUserProfile } from '~/lib/users/user-profile.types';

export function UserProfileHeader({
  profile,
  onEdit,
  walletManagementHref,
  moreMenu,
}: {
  profile: PublicUserProfile;
  onEdit?: () => void;
  walletManagementHref?: string;
  moreMenu?: ReactNode;
}) {
  const ui = useUiTranslation();
  const cache = profile.currentAvatar?.renderCache;
  return (
    <header className="space-y-4 px-3 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar
            size="2xl"
            src={cache?.derivatives?.md?.url || cache?.original?.url || undefined}
            alt=""
            aria-hidden="true"
            fallback={
              cache?.original?.blurhash ? (
                <AvatarBlurhash hash={cache.original.blurhash} />
              ) : (
                profile.displayName?.slice(0, 1) || '?'
              )
            }
          />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{profile.displayName}</h1>
            <p className="truncate text-sm text-muted-foreground">@{profile.handle}</p>
          </div>
        </div>
        {onEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <ComposePostButton />
            <Button appearance="outline" tone="neutral" size="md" onClick={onEdit}>
              {ui('profile.editProfile_d8c7b')}
            </Button>
            {walletManagementHref && (
              <Button
                appearance="outline"
                tone="neutral"
                size="md"
                nativeButton={false}
                render={<Link to={walletManagementHref} />}
              >
                <WalletIcon className="size-4" />
                {ui('profile.walletManagement')}
              </Button>
            )}
            {moreMenu}
          </div>
        )}
      </div>
      {profile.bio && (
        <p className="max-w-2xl text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap text-muted-foreground">
          {profile.bio}
        </p>
      )}
    </header>
  );
}
