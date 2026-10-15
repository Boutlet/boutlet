import { Suspense } from 'react';
import { Await } from 'react-router';

import {
  SidePanelAuthorsSection,
  SidePanelChannelsSection,
  SidePanelTopicsSection,
} from '~/components/domain/post/side-panel-discovery';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useUiTranslation } from '~/lib/i18n';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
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
  const ui = useUiTranslation();
  const { data } = useSidePanelData({ context: 'explore' });
  return (
    <PageSidePanel>
      {desktop && (
        <div className="space-y-10 pt-12">
          <Suspense fallback={<AuthorsSkeleton />}>
            <Await<Promise<HomePostsPage>> resolve={authors} errorElement={null}>
              {(page: HomePostsPage) => (
                <SidePanelAuthorsSection
                  title={ui('explore.authorsToWatch_603f8')}
                  scope={scope}
                  page={page}
                  observeCache
                />
              )}
            </Await>
          </Suspense>
          {data && (
            <>
              <SidePanelTopicsSection
                title={ui('shell.sidebarExploreTopics')}
                topics={data.topics}
              />
              <SidePanelChannelsSection
                title={ui('shell.sidebarExploreChannels')}
                channels={data.channels}
                language={scope.language}
              />
            </>
          )}
        </div>
      )}
    </PageSidePanel>
  );
}

function AuthorsSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-5">
      <Skeleton motion="none" className="h-5 w-32" />
      {[0, 1, 2].map((index) => (
        <div key={index} className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Skeleton motion="none" radius="full" className="size-8" />
            <div className="space-y-1">
              <Skeleton motion="none" className="h-4 w-20" />
              <Skeleton motion="none" className="h-3 w-16" />
            </div>
          </div>
          <Skeleton motion="none" className="h-10 w-full" />
        </div>
      ))}
    </div>
  );
}
