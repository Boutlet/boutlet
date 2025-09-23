import { useEffect, useRef, useState } from 'react';
import { type LoaderFunctionArgs, Outlet } from 'react-router';

import { defaultLoader } from '~/.server/controllers/default.controller';
import { DEFAULT_SIDE_PANEL_WIDTH } from '~/common/config';
import type { ClientSocial } from '~/common/types';
import useAi from '~/hooks/use-ai/use-ai';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useQueries from '~/hooks/use-queries';
import { useResizable } from '~/hooks/use-resizable';
import useShortcuts from '~/hooks/use-shortcuts';
import useSideBar from '~/hooks/use-side-bar';
import { bts, cn } from '~/lib/utils';
import { SideBarPosition, SideBarTab } from '~/stores/use-side-bar-store';

import Header from './components/header/header';
import MobileBar from './components/side-bar/mobile-bar';
import SideBar from './components/side-bar/side-bar';
import useDefaultLoaderData from './hooks/use-default-loader-data';

export const loader = async (args: LoaderFunctionArgs) => {
  return defaultLoader(args);
};

export default function DefaultLayout() {
  // 피드 소셜 초기화
  const { social: socialPromise } = useDefaultLoaderData();
  const [socialInitialize, setSocialInitialize] = useState(false);
  const [social, setSocial] = useState<ClientSocial | null>(null);
  useEffect(() => {
    if (socialPromise instanceof Promise) {
      socialPromise
        .then((data) => {
          setSocial(data as ClientSocial);
          if (!socialInitialize) setSocialInitialize(true);
        })
        .catch((error) => console.error(error));
    }
  }, [socialPromise, socialInitialize]);

  const {
    tab,
    width: storedWidth,
    position,
    toggleTabChange,
    handleTabChange,
    handlePositionChange,
    handleWidthChange,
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

  // 피드 쿼리 있는 경우 피드 열기
  const [queries] = useQueries<{
    feed?: string;
  }>();
  useEffect(() => {
    if (queries.feed && tab !== null && tab !== SideBarTab.FEED) {
      handleTabChange(SideBarTab.FEED, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries]);
  // 피드 디테일 변경된 경우 피드 열기
  const prevSocial = useRef<ClientSocial | null>(bts(social?._id ?? null));
  useEffect(() => {
    if (social && prevSocial.current !== bts(social._id) && tab !== SideBarTab.FEED) {
      handleTabChange(SideBarTab.FEED, false);
    }
    prevSocial.current = bts(social?._id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [social]);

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
            setSocial={setSocial}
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
            social={social}
            setSocial={setSocial}
          />
        )}
      </div>
    </>
  );
}
