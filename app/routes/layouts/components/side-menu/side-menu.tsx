import { useLocation, useNavigate } from 'react-router';

import { ComposeIcon, NotificationIcon, UserIcon } from '~/components/icons';
import Logo from '~/components/svg/logo.svg?react';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import SideMenuItem from './components/side-menu-item';
import SideMenuNavigation from './components/side-menu-navigation';
import SideMenuProfile from './components/side-menu-profile';
import SideMenuSettings from './components/side-menu-settings';

export default function SideMenu() {
  const user = useRootLoaderData()?.user;
  const navigate = useNavigate();
  const location = useLocation();
  const profilePath = user?.handle ? userProfilePath(user.handle) : null;
  return (
    <aside
      aria-label="사이드 메뉴"
      className="sticky top-0 hidden h-dvh min-w-0 flex-col gap-6 self-start overflow-y-auto border-r border-border-subtle bg-surface px-4 py-4.5 d:flex"
    >
      <a
        href="/"
        aria-label="Boutlet 홈으로 이동"
        className="inline-flex w-fit shrink-0 items-center rounded-lg px-3 py-2 text-brand transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Logo aria-hidden="true" focusable="false" className="h-5.5 w-auto" />
      </a>

      <SideMenuNavigation />

      <div className="mt-auto flex shrink-0 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <SideMenuItem
            icon={ComposeIcon}
            label="글쓰기"
            isActive={location.pathname === '/compose'}
            onClick={() => {
              // if (!user) openLoginDialog();
              // else void navigate('/compose');
              void navigate('/compose');
            }}
          />
          <SideMenuItem
            icon={UserIcon}
            label="마이페이지"
            isActive={!!profilePath && location.pathname === profilePath}
            onClick={() => {
              if (profilePath) void navigate(profilePath);
              else openLoginDialog();
            }}
          />
          <SideMenuItem
            icon={NotificationIcon}
            label="알림"
            isActive={location.pathname === '/notifications'}
            onClick={() => {
              if (!user) {
                openLoginDialog();
                return;
              }
              void navigate('/notifications');
            }}
          />
          <SideMenuSettings />
        </div>
        <SideMenuProfile />
      </div>
    </aside>
  );
}
