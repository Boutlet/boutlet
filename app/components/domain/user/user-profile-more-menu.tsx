import { useRef, useState } from 'react';
import { Link } from 'react-router';

import {
  DeleteIcon,
  MoreIcon,
  ServiceOrderIcon,
  UserBlockIcon,
  WalletIcon,
} from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuSeparator,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { outletCopy } from '~/routes/pages/outlet/outlet-copy';

import { DeleteAccountDialog } from './delete-account-dialog';

/** Only mounted for the signed-in user's own profile. */
export function UserProfileMoreMenu({ user }: { user: { id: string; handle: string } }) {
  const ui = useUiTranslation();
  const copy = outletCopy(useUiLanguage());
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const handoffFocus = useRef(false);
  return (
    <>
      <Menu
        open={menuOpen}
        onOpenChange={(open) => {
          if (open) handoffFocus.current = false;
          setMenuOpen(open);
        }}
      >
        <MenuTrigger
          ref={trigger}
          aria-label={ui('profile.moreProfileOptions_837aa')}
          appearance="unstyled"
          render={<Button appearance="outline" tone="neutral" size="md" iconOnly />}
        >
          <MoreIcon className="size-5" />
        </MenuTrigger>
        <MenuPortal className="z-80">
          <MenuPositioner side="bottom" align="end" sideOffset={4}>
            <MenuPopup
              finalFocus={() => (handoffFocus.current ? false : trigger.current)}
            >
              <MenuLinkItem
                onClick={() => setMenuOpen(false)}
                render={<Link to={`${userProfilePath(user.handle)}/accounts`} />}
              >
                <WalletIcon /> {ui('profile.walletManagement')}
              </MenuLinkItem>
              <MenuLinkItem
                onClick={() => setMenuOpen(false)}
                render={<Link to="/outlet/purchases" />}
              >
                <ServiceOrderIcon aria-hidden="true" /> {copy.serviceOrders}
              </MenuLinkItem>
              <MenuLinkItem
                onClick={() => setMenuOpen(false)}
                render={<Link to={`${userProfilePath(user.handle)}/block-users`} />}
              >
                <UserBlockIcon /> {ui('profile.blockedUsers_ecf44')}
              </MenuLinkItem>
              <MenuSeparator />
              <MenuItem
                tone="danger"
                onClick={() => {
                  handoffFocus.current = true;
                  setMenuOpen(false);
                  setDeleteOpen(true);
                }}
              >
                <DeleteIcon /> {ui('profile.deleteAccount_3a0c2')}
              </MenuItem>
            </MenuPopup>
          </MenuPositioner>
        </MenuPortal>
      </Menu>
      <DeleteAccountDialog
        key={`${user.id}:${user.handle}`}
        user={user}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        finalFocus={trigger}
      />
    </>
  );
}
