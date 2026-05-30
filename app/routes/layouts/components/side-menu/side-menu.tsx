import { memo, useState } from 'react';

import FillBookmark from '~/components/motion/icons/fill-bookmark';
import AddSquare from '~/components/svg/add-square.svg?react';
import Bell from '~/components/svg/bell-thin.svg?react';
import FeedThin from '~/components/svg/feed-thin.svg?react';
import PenPost from '~/components/svg/pen-post.svg?react';
import { Separator } from '~/components/ui/separator';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import SideMenuItem from './components/side-menu-item';

export default memo(function SideMenu() {
  const { t } = useRootLoaderData();

  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const handleHover = (id: string) => {
    setActiveMenu(id);
  };
  const handleLeave = () => {
    setActiveMenu(null);
  };

  return (
    <section
      className={cn(
        'h-[calc(100vh-var(--header-m-h))] t:h-[calc(100vh-var(--header-t-h))] d:h-[calc(100vh-var(--header-d-h))]',
        'sticky top-(--header-m-h) right-0 z-50 t:top-(--header-t-h) d:top-(--header-d-h)',
        'hidden shrink-0 pt-6 d:block',
      )}
    >
      {/* 사이드 메뉴 */}
      <nav className="flex w-50 flex-col" onMouseLeave={handleLeave}>
        <SideMenuItem
          id="feed"
          label={t.sideMenu.feed}
          active={activeMenu === 'feed'}
          icon={<FeedThin className="size-4.5" />}
          onClick={() => handleHover('feed')}
          onHover={handleHover}
        />
        <SideMenuItem
          id="notifications"
          label={t.sideMenu.notifications}
          active={activeMenu === 'notifications'}
          icon={<Bell className="size-4.5" />}
          onClick={() => handleHover('notifications')}
          onHover={handleHover}
        />
        <SideMenuItem
          id="bookmarks"
          label={t.sideMenu.bookmarks}
          active={activeMenu === 'bookmarks'}
          icon={<FillBookmark isFilled={false} className="size-4.5" />}
          onClick={() => handleHover('bookmarks')}
          onHover={handleHover}
        />
        <SideMenuItem
          id="write-post"
          label={t.sideMenu.writePost}
          active={activeMenu === 'write-post'}
          icon={<PenPost className="size-4.5" />}
          onClick={() => handleHover('write-post')}
          onHover={handleHover}
        />
        <SideMenuItem
          id="channels"
          label={t.sideMenu.channels}
          active={activeMenu === 'channels'}
          icon={<AddSquare className="size-4.5" />}
          onClick={() => handleHover('channels')}
          onHover={handleHover}
        />
      </nav>
      {/* 가입한 채널 */}
      <Separator className="mx-4 my-2" />
      <div className="ml-8 py-1.25 text-left text-[13px] tracking-widest text-muted-foreground/70">
        가입한 채널
      </div>
    </section>
  );
});
