import { Outlet } from 'react-router';

import SideMenu from './components/side-menu/side-menu';
import SidePanel from './components/side-panel/side-panel';

export default function DefaultLayout() {
  return (
    <div className="grid min-h-full grid-cols-1 d:grid-cols-[14.5rem_minmax(0,1fr)_20rem]">
      <SideMenu />

      <main className="relative min-w-0 p-4 t:p-6">
        <Outlet />
      </main>

      <SidePanel />
    </div>
  );
}
