import { useMatches } from 'react-router';

import { type SidePanelRouteHandle, useSidePanelContainer } from './side-panel-context';

export default function SidePanel() {
  const { setContainer } = useSidePanelContainer();
  const pagePanel = useMatches().some(
    (match) => (match.handle as SidePanelRouteHandle | undefined)?.sidePanel === 'page',
  );
  return (
    <aside
      aria-label="사이드 패널"
      className="sticky top-0 hidden h-dvh min-w-0 self-start overflow-y-auto border-l border-border-subtle p-6 d:block"
    >
      {!pagePanel && 'Side Panel'}
      <div ref={setContainer} hidden={!pagePanel} />
    </aside>
  );
}
