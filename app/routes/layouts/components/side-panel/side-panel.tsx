import { useLocation, useMatches } from 'react-router';

import { DragScrollY } from '~/components/ui/patterns/drag-scroll-y';
import { useUiTranslation } from '~/lib/i18n';

import { type SidePanelRouteHandle, useSidePanelContainer } from './side-panel-context';
import { SidePanelDefault } from './side-panel-default';
import { SidePanelFooter } from './side-panel-footer';

export default function SidePanel() {
  const ui = useUiTranslation();
  const { pathname } = useLocation();
  const { setContainer } = useSidePanelContainer();
  const pagePanel = useMatches().some(
    (match) => (match.handle as SidePanelRouteHandle | undefined)?.sidePanel === 'page',
  );
  return (
    <aside
      aria-label={ui('shell.sidePanel_d7da2')}
      className="sticky top-0 hidden h-dvh min-h-0 min-w-0 self-start overflow-hidden border-l border-border-subtle d:block"
    >
      <DragScrollY
        key={pathname}
        className="h-full rounded-none"
        contentClassName="flex min-h-full flex-col px-6 py-6 compact-sidebar:pt-4 compact-sidebar:pb-3"
        viewportLabel={ui('shell.sidePanelScrollArea_b16a8')}
        viewportClassName="overscroll-y-auto data-has-overflow-y:overscroll-y-contain"
        scrollbar="hidden"
      >
        <div className="shrink-0">
          {!pagePanel && <SidePanelDefault />}
          <div ref={setContainer} hidden={!pagePanel} />
        </div>
        <SidePanelFooter />
      </DragScrollY>
    </aside>
  );
}
