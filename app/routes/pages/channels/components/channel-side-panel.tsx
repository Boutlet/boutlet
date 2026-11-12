import {
  SidePanelAuthorsSection,
  SidePanelChannelsSection,
} from '~/components/domain/post/side-panel-discovery';
import { SidePanelPostSection } from '~/components/domain/post/side-panel-sections';
import { SidePanelSkeleton } from '~/components/domain/post/side-panel-skeleton';
import { useUiTranslation } from '~/lib/i18n';
import { useSidePanelData } from '~/lib/side-panel/use-side-panel-data';
import { PageSidePanel } from '~/routes/layouts/components/side-panel/side-panel-context';

export function ChannelSidePanel({ channelId }: { channelId?: string }) {
  const ui = useUiTranslation();
  const { data, isInitialPending } = useSidePanelData({ context: 'channel', channelId });
  return (
    <PageSidePanel>
      {isInitialPending ? (
        <SidePanelSkeleton
          sections={[
            { kind: 'recruitments', count: 1 },
            { kind: 'authors', count: 2 },
            ...(!channelId ? [{ kind: 'channels' as const, count: 1 }] : []),
          ]}
        />
      ) : data ? (
        <div className="space-y-8 compact-sidebar:space-y-5">
          <SidePanelPostSection
            title={ui(
              channelId
                ? 'shell.sidebarChannelRecruitments'
                : 'shell.sidebarDirectoryRecruitments',
            )}
            page={data.recruitments}
            scope={data.scope}
            limit={2}
            showBadges
          />
          <SidePanelAuthorsSection
            title={ui('shell.sidebarChannelAuthors')}
            page={data.authors}
            scope={data.scope}
          />
          {!channelId && (
            <SidePanelChannelsSection
              title={ui('shell.sidebarExploreChannels')}
              channels={data.channels}
              language={data.scope.language}
            />
          )}
        </div>
      ) : null}
    </PageSidePanel>
  );
}
