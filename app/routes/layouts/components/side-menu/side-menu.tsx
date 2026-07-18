import { memo, useState } from 'react';
import { Link, useLocation } from 'react-router';

import FillBookmark from '~/components/motion/icons/fill-bookmark';
import AddSquare from '~/components/svg/add-square.svg?react';
import Bell from '~/components/svg/bell-thin.svg?react';
import FeedThin from '~/components/svg/feed-thin.svg?react';
import PenPost from '~/components/svg/pen-post.svg?react';
import { Separator } from '~/components/ui/separator';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { FEED, useFeedStore, userFeedKey } from '~/stores/use-feed-store';
import { useNotificationStore } from '~/stores/use-notification-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import useFeedLoaderData from '../../hooks/use-feed-loader-data';
import SideMenuAccordion from './components/side-menu-accordion';
import SideMenuItem from './components/side-menu-item';

export default memo(function SideMenu() {
  const { t } = useRootLoaderData();
  const { channelSlug } = useFeedLoaderData();

  const location = useLocation();
  const isFeedPage = location.pathname === '/';
  const isNotificationsPage = location.pathname === '/notifications';
  const isBookmarksPage = location.pathname === '/bookmarks';
  const isComposePage = location.pathname === '/compose';
  const isChannelsPage = location.pathname.startsWith('/channels/');
  const isUserPostsPage =
    /^\/[^/]+$/.test(location.pathname) &&
    !['notifications', 'bookmarks', 'compose'].includes(location.pathname.slice(1));

  const [hoverMenu, setHoverMenu] = useState<string | null>(null);
  const handleHover = (id: string) => {
    setHoverMenu(id);
  };
  const handleLeave = () => {
    setHoverMenu(null);
  };

  const { setChannelOpen } = useSideMenuStore();
  const { unreadNotificationsCount } = useNotificationStore();

  const saveListScrollBeforeLeave = () => {
    const scrollTop = useRootScrollStore.getState().getScrollTop();
    if (isFeedPage) {
      useFeedStore.getState().setListScroll(FEED, scrollTop);
    } else if (isChannelsPage && channelSlug) {
      useFeedStore.getState().setListScroll(channelSlug, scrollTop);
    } else if (isUserPostsPage) {
      const handle = location.pathname.slice(1);
      useFeedStore.getState().setListScroll(userFeedKey(handle), scrollTop);
    }
  };

  const handleClickFeed = () => {
    saveListScrollBeforeLeave();
  };
  const handleClickNotifications = () => {
    saveListScrollBeforeLeave();
  };
  const handleClickBookmarks = () => {
    saveListScrollBeforeLeave();
  };
  const handleClickWritePost = () => {
    saveListScrollBeforeLeave();
  };
  const handleClickChannels = () => {
    setChannelOpen(true);
  };

  return (
    <aside
      aria-label="Side menu"
      className={cn(
        'h-[calc(100vh-var(--header-m-h))] t:h-[calc(100vh-var(--header-t-h))] d:h-[calc(100vh-var(--header-d-h))]',
        'sticky top-(--header-m-h) right-0 z-50 t:top-(--header-t-h) d:top-(--header-d-h)',
        'hidden w-55 shrink-0 pt-6 d:block',
      )}
    >
      {/* 사이드 메뉴 */}
      <nav className="flex w-full flex-col" onMouseLeave={handleLeave}>
        <Link to="/">
          <SideMenuItem
            id="feed"
            label={t.sideMenu.feed}
            hovered={hoverMenu === 'feed'}
            active={isFeedPage}
            icon={<FeedThin className="size-4.5" />}
            onClick={handleClickFeed}
            onHover={handleHover}
          />
        </Link>
        <Link to="/notifications">
          <SideMenuItem
            id="notifications"
            label={t.sideMenu.notifications}
            hovered={hoverMenu === 'notifications'}
            active={isNotificationsPage}
            icon={<Bell className="size-4.5" />}
            iconHighlighted={unreadNotificationsCount > 0}
            onClick={handleClickNotifications}
            onHover={handleHover}
          />
        </Link>
        <Link to="/bookmarks">
          <SideMenuItem
            id="bookmarks"
            label={t.sideMenu.bookmarks}
            hovered={hoverMenu === 'bookmarks'}
            active={isBookmarksPage}
            icon={<FillBookmark isFilled={false} className="size-4.5" />}
            onClick={handleClickBookmarks}
            onHover={handleHover}
          />
        </Link>
        <Link to="/compose">
          <SideMenuItem
            id="write-post"
            label={t.sideMenu.writePost}
            hovered={hoverMenu === 'write-post'}
            active={isComposePage}
            icon={<PenPost className="size-4.5" />}
            onClick={handleClickWritePost}
            onHover={handleHover}
          />
        </Link>
        <SideMenuItem
          id="channels"
          label={t.sideMenu.channels}
          hovered={hoverMenu === 'channels'}
          active={false}
          icon={<AddSquare className="size-4.5" />}
          onClick={handleClickChannels}
          onHover={handleHover}
        />
      </nav>
      {/* 가입한 채널 */}
      <Separator className="mx-4 my-2" />
      <SideMenuAccordion className="w-full px-8" />
    </aside>
  );
});
