import { useLocation } from 'react-router';

import { DragScrollY } from '~/components/ui/patterns/drag-scroll-y';
import { useUiTranslation } from '~/lib/i18n';

import SideMenuContent from './side-menu-content';

export default function SideMenu() {
  const ui = useUiTranslation();
  const { pathname } = useLocation();
  return (
    <aside
      aria-label={ui('shell.sideMenu_74efd')}
      className="sticky top-0 hidden h-dvh min-h-0 min-w-0 self-start overflow-hidden border-r border-border-subtle bg-surface d:block"
    >
      <DragScrollY
        key={pathname}
        className="h-full rounded-none"
        contentClassName="flex min-h-full flex-col px-4 py-4.5"
        viewportLabel={ui('shell.sideMenuScrollArea_b4edc')}
        viewportClassName="overscroll-y-auto data-has-overflow-y:overscroll-y-contain"
        scrollbar="hidden"
      >
        <SideMenuContent className="min-h-auto" />
      </DragScrollY>
    </aside>
  );
}
