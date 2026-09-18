import { useRef, useState } from 'react';

import { DeleteIcon, MoreIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';

import { DeleteAccountDialog } from './delete-account-dialog';

/** Only mounted for the signed-in user's own profile. */
export function UserProfileMoreMenu({ user }: { user: { id: string; handle: string } }) {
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
          aria-label="마이페이지 더 보기"
          appearance="unstyled"
          render={<Button appearance="outline" tone="neutral" size="md" iconOnly />}
        >
          <MoreIcon className="size-5" />
        </MenuTrigger>
        <MenuPortal>
          <MenuPositioner side="bottom" align="end" sideOffset={4} className="z-80">
            <MenuPopup
              finalFocus={() => (handoffFocus.current ? false : trigger.current)}
            >
              <MenuItem
                tone="danger"
                onClick={() => {
                  handoffFocus.current = true;
                  setMenuOpen(false);
                  setDeleteOpen(true);
                }}
              >
                <DeleteIcon /> 회원 탈퇴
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
