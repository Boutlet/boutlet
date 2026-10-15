import { useSidePanelData } from '~/lib/side-panel/use-side-panel-data';

import { SidePanelIssues } from './side-panel-issues';
import { SidePanelRecruitments } from './side-panel-recruitments';

export function SidePanelDefault() {
  const { data, scope } = useSidePanelData({ context: 'default' });
  if (!data) return null;
  const hasRecruitments = Boolean(data.recruitments?.items.length);
  const hasIssues = Boolean(data.stories?.items.length);
  if (!hasRecruitments && !hasIssues) return null;

  return (
    <div className="space-y-10 pt-12">
      <SidePanelRecruitments page={data.recruitments} scope={scope} />
      <SidePanelIssues page={data.stories} scope={scope} />
    </div>
  );
}
