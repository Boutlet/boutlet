import { LogOutIcon, UserRoundPlusIcon } from 'lucide-react';

import { logoutCopy } from '~/components/domain/auth/logout-copy';
import { MenuGroup, MenuItem } from '~/components/ui/primitives/menu';
import { openAccountSwitchDialog } from '~/stores/use-login-dialog-store';

interface Props {
  language: string;
  onLogout: () => void;
}

export default function SideMenuProfileMenu({ language, onLogout }: Props) {
  const copy = logoutCopy(language);
  return (
    <MenuGroup aria-label={copy.accountMenu}>
      <MenuItem onClick={openAccountSwitchDialog}>
        <UserRoundPlusIcon aria-hidden="true" />
        {copy.switchAccount}
      </MenuItem>
      <MenuItem onClick={onLogout}>
        <LogOutIcon aria-hidden="true" />
        {copy.logout}
      </MenuItem>
    </MenuGroup>
  );
}
