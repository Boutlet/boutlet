import { useLocation, useMatches } from 'react-router';

import { DragScrollY } from '~/components/ui/patterns/drag-scroll-y';

import { type SidePanelRouteHandle, useSidePanelContainer } from './side-panel-context';
import { SidePanelFooter } from './side-panel-footer';
import { SidePanelIssues } from './side-panel-issues';

export default function SidePanel() {
  const { pathname } = useLocation();
  const { setContainer } = useSidePanelContainer();
  const pagePanel = useMatches().some(
    (match) => (match.handle as SidePanelRouteHandle | undefined)?.sidePanel === 'page',
  );
  return (
    <aside
      aria-label="사이드 패널"
      className="sticky top-0 hidden h-dvh min-h-0 min-w-0 self-start overflow-hidden border-l border-border-subtle d:block"
    >
      <DragScrollY
        key={pathname}
        className="h-full rounded-none"
        contentClassName="flex min-h-full flex-col p-6"
        viewportLabel="사이드 패널 스크롤"
        viewportClassName="overscroll-y-auto data-has-overflow-y:overscroll-y-contain"
        scrollbar="hidden"
      >
        <div className="shrink-0">
          {!pagePanel && <SidePanelIssues />}
          <div ref={setContainer} hidden={!pagePanel} />
        </div>
        <SidePanelFooter />
      </DragScrollY>
    </aside>
  );
}
