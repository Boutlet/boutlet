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
  { id: 'home', label: '홈', icon: HomeIcon },
  { id: 'explore', label: '탐색', icon: ExploreIcon },
  { id: 'leaderboard', label: '리더보드', icon: LeaderboardIcon },
  { id: 'channels', label: '채널', icon: ChannelIcon },
  { id: 'activity', label: '내 활동', icon: ActivityIcon },
  { id: 'bookmarks', label: '북마크', icon: BookmarkIcon },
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
                (item.id === 'home' && pathname === '/') ||
                (item.id === 'bookmarks' && pathname === '/bookmarks')
              }
              onClick={
                item.id === 'home'
                  ? () => void navigate('/')
                  : item.id === 'bookmarks'
                    ? () => {
                        if (!user) {
                          openLoginDialog();
                          return;
                        }
                        void navigate('/bookmarks');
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
