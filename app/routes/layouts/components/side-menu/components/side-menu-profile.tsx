import { Avatar } from '~/components/ui/primitives/avatar';
import {
  Menu,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';

import SideMenuProfileMenu from './side-menu-profile-menu';

const mockProfile = {
  displayName: '김지원',
  handle: 'jiwon',
};

export default function SideMenuProfile() {
  return (
    <Menu>
      <MenuTrigger
        appearance="unstyled"
        aria-label={`${mockProfile.displayName} 프로필 메뉴`}
        className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-focus data-popup-open:bg-muted/60"
      >
        <Avatar
          size="md"
          alt=""
          aria-hidden="true"
          fallback={mockProfile.displayName.slice(0, 1)}
        />

        <span className="min-w-0 flex-1">
          <span
            title={mockProfile.displayName}
            className="block truncate text-sm font-semibold text-foreground"
          >
            {mockProfile.displayName}
          </span>
          <span
            title={`@${mockProfile.handle}`}
            className="block truncate text-xs text-muted-foreground"
          >
            @{mockProfile.handle}
          </span>
        </span>
      </MenuTrigger>

      <MenuPortal>
        <MenuPositioner side="top" align="start" sideOffset={8}>
          <MenuPopup className="w-64">
            <SideMenuProfileMenu />
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
