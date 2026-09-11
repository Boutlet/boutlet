import { Outlet } from 'react-router';

import Header from './components/headers/header';

export default function DefaultLayout() {
  return (
    <div className="flex min-h-full flex-col">
      <Header />

      <main className="relative min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
