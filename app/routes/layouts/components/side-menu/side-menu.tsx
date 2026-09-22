import { useUiTranslation } from '~/lib/i18n';

import SideMenuContent from './side-menu-content';

export default function SideMenu() {
  const ui = useUiTranslation();
  return (
    <aside
      aria-label={ui('shell.sideMenu_74efd')}
      className="sticky top-0 hidden h-dvh min-w-0 flex-col self-start overflow-y-auto border-r border-border-subtle bg-surface px-4 py-4.5 d:flex"
    >
      <SideMenuContent />
    </aside>
  );
}
