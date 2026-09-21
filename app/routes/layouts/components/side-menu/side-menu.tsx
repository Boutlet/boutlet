import SideMenuContent from './side-menu-content';

export default function SideMenu() {
  return (
    <aside
      aria-label="사이드 메뉴"
      className="sticky top-0 hidden h-dvh min-w-0 flex-col self-start overflow-y-auto border-r border-border-subtle bg-surface px-4 py-4.5 d:flex"
    >
      <SideMenuContent />
    </aside>
  );
}
