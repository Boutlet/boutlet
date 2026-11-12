import { Suspense } from 'react';
import { Await } from 'react-router';

import {
  SidePanelAuthorsSection,
  SidePanelTopicsSection,
} from '~/components/domain/post/side-panel-discovery';
import { SidePanelSkeleton } from '~/components/domain/post/side-panel-skeleton';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useUiTranslation } from '~/lib/i18n';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import type { SidePanelTopic } from '~/lib/side-panel/side-panel.types';
import { useSidePanelData } from '~/lib/side-panel/use-side-panel-data';
import { PageSidePanel } from '~/routes/layouts/components/side-panel/side-panel-context';

export function ExploreSidePanel({
  scope,
  authors,
}: {
  scope: HomePostsScope;
  authors: Promise<HomePostsPage>;
}) {
  const desktop = useDesktopQuery();
  const { data, isInitialPending } = useSidePanelData({ context: 'explore' });
  const topics = data?.topics ?? [];
  const loading = (
    <SidePanelSkeleton sections={[{ kind: 'authors', count: 3 }, { kind: 'topics' }]} />
  );
  return (
    <PageSidePanel>
      {desktop &&
        (isInitialPending ? (
          loading
        ) : (
          <Suspense fallback={loading}>
            <Await<Promise<HomePostsPage>>
              resolve={authors}
              errorElement={
                <ExploreSidePanelContent scope={scope} authors={null} topics={topics} />
              }
            >
              {(page: HomePostsPage) => (
                <ExploreSidePanelContent scope={scope} authors={page} topics={topics} />
              )}
            </Await>
          </Suspense>
        ))}
    </PageSidePanel>
  );
}

/** Reveal the complete panel after both sources settle; omit only unavailable sections. */
function ExploreSidePanelContent({
  scope,
  authors,
  topics,
}: {
  scope: HomePostsScope;
  authors: HomePostsPage | null;
  topics: SidePanelTopic[];
}) {
  const ui = useUiTranslation();
  if (!authors?.items.length && !topics.length) return null;
  return (
    <div className="space-y-8 compact-sidebar:space-y-5">
      <SidePanelAuthorsSection
        title={ui('explore.authorsToWatch_603f8')}
        scope={scope}
        page={authors}
        observeCache
      />
      <SidePanelTopicsSection title={ui('shell.sidebarExploreTopics')} topics={topics} />
    </div>
  );
}
