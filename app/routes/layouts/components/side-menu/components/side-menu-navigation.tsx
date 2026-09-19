import { useLocation, useNavigate } from 'react-router';

import {
  ActivityIcon,
  BookmarkIcon,
  ChannelIcon,
  ExploreIcon,
  HomeIcon,
  LeaderboardIcon,
} from '~/components/icons';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import SideMenuItem from './side-menu-item';

const navigationItems = [
  { id: 'home', label: '홈', icon: HomeIcon, to: '/' },
  { id: 'explore', label: '탐색', icon: ExploreIcon, to: '/explore' },
  { id: 'channels', label: '채널', icon: ChannelIcon, to: '/channels' },
  {
    id: 'leaderboard',
    label: '리더보드',
    icon: LeaderboardIcon,
    to: '/leaderboard',
  },
  {
    id: 'activity',
    label: '내 활동',
    icon: ActivityIcon,
    to: '/activity',
    requiresAuth: true,
  },
  {
    id: 'bookmarks',
    label: '북마크',
    icon: BookmarkIcon,
    to: '/bookmarks',
    requiresAuth: true,
  },
] as const;

export default function SideMenuNavigation() {
  const user = useRootLoaderData()?.user;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <nav aria-label="주 메뉴" className="shrink-0">
      <ul className="flex flex-col gap-1">
        {navigationItems.map((item) => (
          <li key={item.id}>
            <SideMenuItem
              icon={item.icon}
              label={item.label}
              isActive={
                'to' in item &&
                (pathname === item.to ||
                  (item.id === 'channels' && pathname.startsWith('/channels/')))
              }
              onClick={
                'to' in item
                  ? () => {
                      if ('requiresAuth' in item && item.requiresAuth && !user) {
                        openLoginDialog();
                        return;
                      }
                      void navigate(item.to);
                    }
                  : undefined
              }
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}
