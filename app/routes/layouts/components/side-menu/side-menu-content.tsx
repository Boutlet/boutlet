import { useLocation, useNavigate } from 'react-router';
import { cn } from 'tailwind-variants';

import { ComposeIcon, NotificationIcon, UserIcon } from '~/components/icons';
import Logo from '~/components/svg/logo.svg?react';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';
import { useNotificationUnreadCount } from '~/lib/notifications/use-notification-unread-count';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import SideMenuItem from './components/side-menu-item';
import SideMenuNavigation from './components/side-menu-navigation';
import SideMenuProfile from './components/side-menu-profile';
import SideMenuSettings from './components/side-menu-settings';
import { SideMenuUiContext, type SideMenuVariant } from './side-menu-ui-context';

type SideMenuContentProps = {
  variant?: SideMenuVariant;
  onDismiss?: () => void;
  className?: string;
};

export default function SideMenuContent({
  variant = 'sidebar',
  onDismiss,
  className,
}: SideMenuContentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const user = root?.user;
  const homePath = getLocalizedSitePath('/', uiLanguage(root?.lang));
  const { data: unreadCount } = useNotificationUnreadCount(user?.id ?? null);
  const navigate = useNavigate();
  const location = useLocation();
  const profilePath = user?.handle ? userProfilePath(user.handle) : null;

  return (
    <SideMenuUiContext.Provider value={{ variant, onDismiss }}>
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-3 t:gap-6',
          variant === 'drawer'
            ? '[--side-menu-surface:var(--bui-surface-raised)]'
            : '[--side-menu-surface:var(--bui-surface)]',
          className,
        )}
      >
        <a
          href={homePath}
          aria-label={ui('shell.goToBoutletHome_46a50')}
          className="inline-flex w-fit shrink-0 items-center rounded-lg px-2.5 py-1.5 text-brand transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-focus t:px-3 t:py-2"
        >
          <Logo aria-hidden="true" focusable="false" className="h-4.5 w-auto t:h-5.5" />
        </a>

        <SideMenuNavigation />

        <div className="mt-auto flex shrink-0 flex-col gap-3 border-t border-border-subtle pt-3">
          <div className="flex flex-col gap-1">
            <SideMenuItem
              icon={ComposeIcon}
              label={ui('shell.writeAPost_b22f3')}
              isActive={location.pathname === '/compose'}
              onClick={() => {
                void navigate('/compose');
              }}
            />
            <SideMenuItem
              icon={UserIcon}
              label={ui('shell.myPage_f5c32')}
              isActive={!!profilePath && location.pathname === profilePath}
              onClick={() => {
                if (profilePath) void navigate(profilePath);
                else openLoginDialog();
              }}
            />
            <SideMenuItem
              icon={NotificationIcon}
              label={ui('shell.notifications_e29d1')}
              indicatorLabel={
                user && (unreadCount ?? 0) > 0
                  ? ui('shell.unreadNotifications')
                  : undefined
              }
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
      </div>
    </SideMenuUiContext.Provider>
  );
}
