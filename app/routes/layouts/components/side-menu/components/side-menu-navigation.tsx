import { ShoppingBag } from 'lucide-react';
import { useLocation } from 'react-router';

import {
  ActivityIcon,
  BookmarkIcon,
  ChannelIcon,
  ExploreIcon,
  HomeIcon,
  LeaderboardIcon,
  MarketIcon,
} from '~/components/icons';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';
import { getLocalizedSitePath, stripSitePathLanguage } from '~/lib/i18n/site-path';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import SideMenuItem from './side-menu-item';

const navigationItems = [
  { id: 'home', label: 'shell.home_13a46', icon: HomeIcon, to: '/' },
  { id: 'explore', label: 'shell.explore_f1357', icon: ExploreIcon, to: '/explore' },

  { id: 'channels', label: 'shell.channels_0bbf7', icon: ChannelIcon, to: '/channels' },
  {
    id: 'leaderboard',
    label: 'shell.leaderboard_0fd6f',
    icon: LeaderboardIcon,
    to: '/leaderboard',
  },
  {
    id: 'activity',
    label: 'shell.myActivity_6bc62',
    icon: ActivityIcon,
    to: '/activity',
    requiresAuth: true,
  },
  {
    id: 'bookmarks',
    label: 'shell.bookmarks_7a910',
    icon: BookmarkIcon,
    to: '/bookmarks',
    requiresAuth: true,
  },
  { id: 'markets', label: 'markets.title', icon: MarketIcon, to: '/markets' },
  { id: 'outlet', label: 'shell.outlet', icon: ShoppingBag, to: '/outlet' },
] as const;

export default function SideMenuNavigation() {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const user = root?.user;
  const homePath = getLocalizedSitePath('/', uiLanguage(root?.lang));
  const { pathname } = useLocation();
  const sitePathname = stripSitePathLanguage(pathname);
  return (
    <nav aria-label={ui('shell.mainNavigation_7a81f')} className="shrink-0">
      <ul className="flex flex-col gap-1">
        {navigationItems.map((item) => (
          <li
            key={item.id}
            className={
              item.id === 'markets'
                ? 'mt-1 border-t border-border-subtle pt-2'
                : undefined
            }
          >
            <SideMenuItem
              href={item.id === 'home' ? homePath : item.to}
              icon={item.icon}
              label={ui(item.label)}
              isActive={
                'to' in item &&
                (sitePathname === item.to ||
                  ((item.id === 'channels' ||
                    item.id === 'markets' ||
                    item.id === 'outlet') &&
                    sitePathname.startsWith(`${item.to}/`)))
              }
              onClick={
                'to' in item
                  ? (event) => {
                      if ('requiresAuth' in item && item.requiresAuth && !user) {
                        event.preventDefault();
                        openLoginDialog();
                        return;
                      }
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
