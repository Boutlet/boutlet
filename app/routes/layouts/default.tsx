import { useEffect } from 'react';
import { type LoaderFunctionArgs, Outlet } from 'react-router';

import { defaultLoader } from '~/.server/controllers/default.controller';
import { MAX_PANEL_WIDTH, MIN_PANEL_WIDTH } from '~/common/config';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useNotifications from '~/hooks/use-notifications/use-notifications';
import { useResizable } from '~/hooks/use-resizable';
import useShortcuts from '~/hooks/use-shortcuts';
import useSideBar from '~/hooks/use-side-bar';
import useSideMenu from '~/hooks/use-side-menu';
import useStream from '~/hooks/use-stream/use-stream';
import { buildDefaultJsonLd } from '~/lib/seo/json-ld';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarPosition } from '~/stores/use-side-bar-store';

import ChannelDialog from './components/channel/channel-dialog';
import Header from './components/header/header';
import BookmarkSheet from './components/me/bookmark/bookmark-sheet';
import PostCurateDialog from './components/side-bar/feed/components/feed-posts/components/post-curate/post-curate-dialog';
import MobileBar from './components/side-bar/mobile-bar';
import SideBar from './components/side-bar/side-bar';

export const loader = async (args: LoaderFunctionArgs) => {
  return defaultLoader(args);
};

export default function DefaultLayout() {
  const sideBar = useSideBar();
  const {
    tab,
    width: storedWidth,
    position,
    toggleTabChange,
    handlePositionChange,
    handleWidthChange,
    channelOpen,
    setChannelOpen,
    bookmarkOpen,
    setBookmarkOpen,
  } = sideBar;
  const { containerRef, isResizing, width, handleMouseDown } = useResizable(storedWidth, {
    min: MIN_PANEL_WIDTH,
    max: MAX_PANEL_WIDTH,
    position,
  });
  useShortcuts(sideBar);
  useEffect(() => {
    if (!isResizing && storedWidth !== width) {
      handleWidthChange(width);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isResizing]);

  const { selectedPost, curateDialogOpen, setCurateDialogOpen } = useSideMenu();

  useStream();
  useNotifications();
  const isDesktop = useDesktopQuery();

  const jsonLd = buildDefaultJsonLd();

  // 언마운트시 Feed Store 초기화
  useEffect(() => {
    return () => {
      useFeedStore.getState().reset();
    };
  }, []);

  return (
    <>
      <script
        id="boutlet-json-ld"
        data-json-ld="boutlet"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd),
        }}
      />
      <Header />
      <div
        ref={containerRef}
        className={cn(
          'relative flex min-h-[calc(100dvh-var(--header-m-h))] w-full t:min-h-[calc(100vh-var(--header-t-h))] d:min-h-[calc(100vh-var(--header-d-h))]',
          position === SideBarPosition.LEFT ? 'flex-row-reverse' : 'flex-row',
        )}
      >
        <main className="max-w-dvw grow">
          <Outlet />
        </main>
        {!isDesktop ? (
          <MobileBar tab={tab} onTabChange={toggleTabChange} />
        ) : (
          <SideBar
            tab={tab}
            position={position}
            onTabChange={toggleTabChange}
            onPositionChange={handlePositionChange}
            panelWidth={width}
            isResizing={isResizing}
            onResize={handleMouseDown}
          />
        )}

        {/* 채널 다이얼로그 */}
        <ChannelDialog open={channelOpen} onOpenChange={setChannelOpen} />

        {/* 큐레이트 다이얼로그 */}
        <PostCurateDialog
          open={curateDialogOpen}
          onOpenChange={setCurateDialogOpen}
          post={selectedPost}
        />

        {/* 북마크 시트 */}
        <BookmarkSheet open={bookmarkOpen} onOpenChange={setBookmarkOpen} />
      </div>
    </>
  );
}
