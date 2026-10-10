import { Outlet } from 'react-router';

import { useNativeShell } from '~/components/domain/native-shell-provider';
import { PostMoreMenuProvider } from '~/components/domain/post/post-item/components/post-more-menu-provider';

import { HeaderBackProvider } from './components/header/header-back-context';
import MobileHeader from './components/header/mobile-header';
import SideMenu from './components/side-menu/side-menu';
import SidePanel from './components/side-panel/side-panel';
import { SidePanelProvider } from './components/side-panel/side-panel-context';

export default function DefaultLayout() {
  const { available } = useNativeShell();
  return (
    <HeaderBackProvider>
      <SidePanelProvider>
        <div
          data-layout-default
          data-native-shell={available || undefined}
          className="grid min-h-full grid-cols-1 content-start d:grid-cols-[14.5rem_minmax(0,1fr)_20rem] d:content-stretch"
        >
          <MobileHeader />
          <SideMenu />

          <main className="relative min-w-0 p-4 has-data-post-detail:pb-0 t:p-6">
            <PostMoreMenuProvider>
              <Outlet />
            </PostMoreMenuProvider>
          </main>

          <SidePanel />
        </div>
      </SidePanelProvider>
    </HeaderBackProvider>
  );
}
