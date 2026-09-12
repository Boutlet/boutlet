import Logo from '~/components/svg/logo.svg?react';

import SideMenuNavigation from './components/side-menu-navigation';

export default function SideMenu() {
  return (
    <aside
      aria-label="사이드 메뉴"
      className="sticky top-0 hidden h-dvh min-w-0 flex-col gap-6 self-start overflow-y-auto border-r px-4 py-6 d:flex"
    >
      <a
        href="/"
        aria-label="Boutlet 홈으로 이동"
        className="inline-flex w-fit shrink-0 items-center rounded-lg px-3 py-2 text-foreground transition-opacity outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Logo aria-hidden="true" focusable="false" className="h-8 w-auto" />
      </a>

      <SideMenuNavigation />
    </aside>
  );
}
