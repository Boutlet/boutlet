import { SidePanelSkeleton } from '~/components/domain/post/side-panel-skeleton';
import { useSidePanelData } from '~/lib/side-panel/use-side-panel-data';

import { SidePanelIssues } from './side-panel-issues';
import { SidePanelRecruitments } from './side-panel-recruitments';

export function SidePanelDefault() {
  const { data, scope, isInitialPending } = useSidePanelData({ context: 'default' });
  if (isInitialPending)
    return (
      <SidePanelSkeleton
        sections={[
          { kind: 'recruitments', count: 1 },
          { kind: 'posts', count: 2 },
        ]}
      />
    );
  if (!data) return null;
  const hasRecruitments = Boolean(data.recruitments?.items.length);
  const hasIssues = Boolean(data.stories?.items.length);
  if (!hasRecruitments && !hasIssues) return null;

  return (
    <div className="space-y-8 compact-sidebar:space-y-5">
      <SidePanelRecruitments page={data.recruitments} scope={scope} />
      <SidePanelIssues page={data.stories} scope={scope} />
    </div>
  );
}
