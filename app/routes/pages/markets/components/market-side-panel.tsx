import { PostSidePanelList } from '~/components/domain/post/post-side-panel-list';
import { SidePanelTopicsSection } from '~/components/domain/post/side-panel-discovery';
import { SidePanelPostSection } from '~/components/domain/post/side-panel-sections';
import { SidePanelSkeleton } from '~/components/domain/post/side-panel-skeleton';
import { useUiTranslation } from '~/lib/i18n';
import { useSidePanelData } from '~/lib/side-panel/use-side-panel-data';
import { PageSidePanel } from '~/routes/layouts/components/side-panel/side-panel-context';

export function MarketSidePanel({ symbol }: { symbol?: string }) {
  const ui = useUiTranslation();
  const { data, isInitialPending } = useSidePanelData({ context: 'market', symbol });
  return (
    <PageSidePanel>
      {isInitialPending ? (
        <SidePanelSkeleton
          sections={[
            { kind: 'recruitments', count: 1 },
            { kind: 'posts', count: 2 },
            { kind: 'topics', count: 3 },
          ]}
        />
      ) : data ? (
        <div className="space-y-8 compact-sidebar:space-y-5">
          <SidePanelPostSection
            title={
              symbol
                ? ui('shell.sidebarAssetRecruitments', { symbol })
                : ui('shell.sidebarMarketRecruitments')
            }
            page={data.recruitments}
            scope={data.scope}
            limit={2}
            showBadges
            spacious
          />
          {!!data.stories?.items.length && (
            <PostSidePanelList
              title={
                symbol
                  ? ui('shell.sidebarAssetStories', { symbol })
                  : ui('shell.sidebarMarketStories')
              }
              posts={data.stories.items.slice(0, 3)}
              scope={data.scope}
              resources={data.stories.resources}
            />
          )}
          <SidePanelTopicsSection
            title={ui('shell.sidebarMarketTopics')}
            topics={data.topics}
          />
        </div>
      ) : null}
    </PageSidePanel>
  );
}
