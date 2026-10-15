import { SidePanelPostSection } from '~/components/domain/post/side-panel-sections';
import { useUiTranslation } from '~/lib/i18n';
import { useSidePanelData } from '~/lib/side-panel/use-side-panel-data';

import { SidePanelIssues } from './side-panel-issues';
import { SidePanelSeason } from './side-panel-season';

export function SidePanelDefault() {
  const ui = useUiTranslation();
  const { data, scope } = useSidePanelData({ context: 'default' });
  return (
    <div className="space-y-10 pt-12">
      <SidePanelSeason season={data?.season ?? null} language={scope.language} />
      <SidePanelPostSection
        title={ui('shell.sidebarJoinNow')}
        page={data?.recruitments}
        scope={scope}
        limit={2}
        showBadges
      />
      <SidePanelIssues excludeIds={data?.recruitments?.items.map((post) => post.id)} />
    </div>
  );
}
