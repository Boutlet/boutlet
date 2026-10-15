import {
  SidePanelAuthorsSection,
  SidePanelChannelsSection,
} from '~/components/domain/post/side-panel-discovery';
import { SidePanelPostSection } from '~/components/domain/post/side-panel-sections';
import { useUiTranslation } from '~/lib/i18n';
import { useSidePanelData } from '~/lib/side-panel/use-side-panel-data';
import { PageSidePanel } from '~/routes/layouts/components/side-panel/side-panel-context';

export function ChannelSidePanel({ channelId }: { channelId?: string }) {
  const ui = useUiTranslation();
  const { data } = useSidePanelData({ context: 'channel', channelId });
  return (
    <PageSidePanel>
      {data && (
        <div className="space-y-10 pt-12">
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
      )}
    </PageSidePanel>
  );
}
