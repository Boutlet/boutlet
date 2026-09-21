import { useRef, useState } from 'react';

import { loginCopy } from '~/components/domain/auth/login-copy';
import { LogoutDialog } from '~/components/domain/auth/logout-dialog';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { useSideMenuUi } from '../side-menu-ui-context';
import SideMenuProfileMenu from './side-menu-profile-menu';

export default function SideMenuProfile() {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const user = root?.user;
  const { variant, onDismiss } = useSideMenuUi();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const profileButton = useRef<HTMLButtonElement>(null);
  const isDrawer = variant === 'drawer';

  const displayName = user?.displayName || user?.handle || ui('shell.user_5c50d');
  const avatarCache = user?.currentAvatar?.renderCache;

  return (
    <>
      {user ? (
        <Menu>
          <MenuTrigger
            ref={profileButton}
            appearance="unstyled"
            aria-label={ui('shell.valueProfileMenu_ecd3f', { p0: displayName })}
            className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-focus data-popup-open:bg-muted/60"
          >
            <Avatar
              size="md"
              src={
                avatarCache?.derivatives?.md?.url ||
                avatarCache?.original?.url ||
                undefined
              }
              alt=""
              aria-hidden="true"
              fallback={
                avatarCache?.original?.blurhash ? (
                  <AvatarBlurhash hash={avatarCache.original.blurhash} />
                ) : (
                  displayName.slice(0, 1)
                )
              }
            />

            <span className="min-w-0 flex-1">
              <span
                title={displayName}
                className="block truncate text-sm font-semibold text-foreground"
              >
                {displayName}
              </span>
              {user.handle && (
                <span
                  title={`@${user.handle}`}
                  className="block truncate text-xs text-muted-foreground"
                >
                  @{user.handle}
                </span>
              )}
            </span>
          </MenuTrigger>

          <MenuPortal>
            <MenuPositioner
              side="top"
              align="start"
              sideOffset={8}
              className={isDrawer ? 'z-80!' : undefined}
            >
              <MenuPopup className="w-64">
                <SideMenuProfileMenu
                  language={root?.lang ?? 'ko'}
                  onLogout={() => {
                    onDismiss?.();
                    setLogoutOpen(true);
                  }}
                />
              </MenuPopup>
            </MenuPositioner>
          </MenuPortal>
        </Menu>
      ) : (
        <Button ref={profileButton} className="w-full" onClick={openLoginDialog}>
          {loginCopy(root?.lang ?? 'ko').login}
        </Button>
      )}
      <LogoutDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        finalFocus={profileButton}
      />
    </>
  );
}
