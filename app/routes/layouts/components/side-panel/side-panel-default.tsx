import { SidePanelSkeleton } from '~/components/domain/post/side-panel-skeleton';
import {
  SIDE_PANEL_ISSUES_LIMIT,
  SIDE_PANEL_RECRUITMENTS_LIMIT,
} from '~/lib/posts/post-side-panel';
import { useSidePanelData } from '~/lib/side-panel/use-side-panel-data';

import { SidePanelIssues } from './side-panel-issues';
import { SidePanelRecruitments } from './side-panel-recruitments';

export function SidePanelDefault() {
  const { data, scope, isInitialPending } = useSidePanelData({ context: 'default' });
  if (isInitialPending)
    return (
      <SidePanelSkeleton
        sections={[
          { kind: 'recruitments', count: SIDE_PANEL_RECRUITMENTS_LIMIT },
          { kind: 'posts', count: SIDE_PANEL_ISSUES_LIMIT },
        ]}
      />
    );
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
