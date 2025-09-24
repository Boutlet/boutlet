import { useEffect } from 'react';
import { type LoaderFunctionArgs, Outlet } from 'react-router';

import { defaultLoader } from '~/.server/controllers/default.controller';
import { DEFAULT_SIDE_PANEL_WIDTH } from '~/common/config';
import useAi from '~/hooks/use-ai/use-ai';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useResizable } from '~/hooks/use-resizable';
import useShortcuts from '~/hooks/use-shortcuts';
import useSideBar from '~/hooks/use-side-bar';
import { cn } from '~/lib/utils';
import { SideBarPosition } from '~/stores/use-side-bar-store';

import Header from './components/header/header';
import MobileBar from './components/side-bar/mobile-bar';
import SideBar from './components/side-bar/side-bar';

export const loader = async (args: LoaderFunctionArgs) => {
  return defaultLoader(args);
};

export default function DefaultLayout() {
  const {
    tab,
    width: storedWidth,
    position,
    toggleTabChange,
    handleTabChange,
    handlePositionChange,
    handleWidthChange,
    feedTab,
    handleFeedTabChange,
    social,
    handleSocialChange,
  } = useSideBar();
  const { containerRef, isResizing, width, handleMouseDown } = useResizable(storedWidth, {
    min: DEFAULT_SIDE_PANEL_WIDTH,
    max: 840,
    position,
  });
  useShortcuts();
  const ai = useAi();
  useEffect(() => {
    if (!isResizing && storedWidth !== width) {
      handleWidthChange(width);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isResizing]);

  const isDesktop = useDesktopQuery();

  return (
    <>
      <Header />
      <div
        ref={containerRef}
        className={cn(
          'relative flex min-h-[calc(100dvh-var(--header-m-h))] w-full t:min-h-[calc(100vh-var(--header-t-h))] d:min-h-[calc(100vh-var(--header-d-h))]',
          position === SideBarPosition.LEFT ? 'flex-row-reverse' : 'flex-row',
        )}
      >
        <main className="max-w-dvw grow-1 pb-20 d:pb-0">
          <Outlet />
        </main>
        {!isDesktop ? (
          <MobileBar
            tab={tab}
            onTabChange={handleTabChange}
            ai={ai}
            social={social}
            onSocialChange={handleSocialChange}
          />
        ) : (
          <SideBar
            tab={tab}
            position={position}
            onTabChange={toggleTabChange}
            onPositionChange={handlePositionChange}
            panelWidth={width}
            isResizing={isResizing}
            onResize={handleMouseDown}
            ai={ai}
            feedTab={feedTab}
            onFeedTabChange={handleFeedTabChange}
            social={social}
            onSocialChange={handleSocialChange}
          />
        )}
      </div>
    </>
  );
}
