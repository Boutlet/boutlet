import { useEffect, useId, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
} from '~/components/ui/primitives/tabs';
import {
  EXPLORE_CATEGORIES,
  type ExploreCategory,
  type ExploreData,
} from '~/lib/explore/explore.types';
import { EXPLORE_ISSUES_LIMIT } from '~/lib/explore/explore-filters';
import { useExplorePosts } from '~/lib/explore/use-explore-posts';
import { useUiTranslation } from '~/lib/i18n';

import { ExploreIssues } from './explore-issues';
import {
  ExploreRecruitments,
  ExploreRecruitmentsError,
  ExploreRecruitmentsSkeleton,
  getExploreRecruitmentEntries,
} from './explore-recruitments';

function ExploreIssuesSkeleton() {
  const ui = useUiTranslation();
  return (
    <div
      role="status"
      aria-label={ui('explore.loadingTrendingTopics_73d7b')}
      className="divide-y divide-border-subtle border-t border-border-subtle"
    >
      {Array.from({ length: EXPLORE_ISSUES_LIMIT }, (_, index) => (
        <div key={index} aria-hidden="true" className="space-y-3 py-6">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function ExploreError({
  reload,
  loading,
}: {
  reload: () => void;
  loading: boolean;
}) {
  const ui = useUiTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground"
    >
      <p>{ui('explore.weCouldnTLoadTheseStoriesPleaseTryAgain_7f4b7')}</p>
      <Button
        appearance="outline"
        tone="neutral"
        size="sm"
        onClick={reload}
        loading={loading}
      >
        {ui('explore.tryAgain_0c767')}
      </Button>
    </div>
  );
}

export function ExploreOverview({
  data,
  loading,
  refreshing,
  reload,
  changeCategory,
  selectedCategory,
}: {
  data: Extract<ExploreData, { mode: 'browse' }>;
  loading: boolean;
  refreshing: boolean;
  reload: () => void;
  changeCategory: (category: ExploreCategory) => void;
  selectedCategory?: ExploreCategory;
}) {
  const ui = useUiTranslation();
  const issuesId = useId();
  const {
    scope,
    category,
    issues,
    issuesError,
    bouts,
    missions,
    boutsError,
    missionsError,
  } = data;
  const scopeKey = JSON.stringify([scope, category]);
  // A changing viewer/topic must not activate refreshes for the old loader scope.
  const boutsQuery = useExplorePosts(
    scope,
    { section: 'bout', category },
    loading || boutsError ? null : bouts,
  );
  const missionsQuery = useExplorePosts(
    scope,
    { section: 'mission', category },
    loading || missionsError ? null : missions,
  );
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [wide, setWide] = useState(false);
  const [tab, setTab] = useState('issues');
  useEffect(() => {
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWide(entry.contentRect.width >= 880);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [container]);
  const issuesSection = (
    <section aria-labelledby={issuesId} className="min-w-0 space-y-4" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={issuesId} className="text-lg font-semibold tracking-tight">
          {ui('explore.trendingTopics_7c784')}
        </h2>
        <span className="text-xs text-muted-foreground">
          {ui('explore.3DayPicks_d68b7')}
        </span>
      </div>
      {loading ? (
        <ExploreIssuesSkeleton />
      ) : issuesError ? (
        <ExploreError reload={reload} loading={refreshing} />
      ) : issues ? (
        <ExploreIssues
          key={scopeKey}
          scope={scope}
          category={category}
          page={issues}
          reload={reload}
          emptyMessage={ui('explore.noTrendingTopicsYet_d8f3b')}
        />
      ) : (
        <p className="border-y border-border-subtle px-4 py-14 text-center text-sm text-muted-foreground">
          {ui('explore.noTrendingTopicsYet_d8f3b')}
        </p>
      )}
    </section>
  );
  const noParticipation =
    !loading &&
    !boutsError &&
    !missionsError &&
    [boutsQuery, missionsQuery].every(
      (query) =>
        !query.isPending &&
        !query.isError &&
        getExploreRecruitmentEntries(query).length === 0,
    );
  const participationSection = (
    <div className="min-w-0 space-y-8">
      {(['bout', 'mission'] as const).map((section) => {
        const page = section === 'bout' ? bouts : missions;
        const query = section === 'bout' ? boutsQuery : missionsQuery;
        const error = section === 'bout' ? boutsError : missionsError;
        const title = ui(
          section === 'bout' ? 'explore.discoverBouts' : 'explore.discoverMissions',
        );
        if (loading || error)
          return (
            <section
              key={section}
              aria-label={title}
              className="min-w-0 space-y-4"
              aria-busy={loading}
            >
              <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
              {loading ? (
                <ExploreRecruitmentsSkeleton />
              ) : (
                <ExploreRecruitmentsError reload={reload} loading={refreshing} />
              )}
            </section>
          );
        return page ? (
          <ExploreRecruitments
            key={`${scopeKey}:${section}`}
            scope={scope}
            section={section}
            query={query}
            reload={reload}
          />
        ) : null;
      })}
      {noParticipation && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border-subtle bg-surface-raised px-5 py-10 text-center text-sm text-muted-foreground">
          <p>{ui('explore.noParticipation')}</p>
          {category !== 'all' && (
            <Button
              appearance="outline"
              tone="neutral"
              size="sm"
              onClick={() => changeCategory('all')}
            >
              {ui('explore.seeAllTopics')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
  return (
    <>
      <div
        role="group"
        aria-label={ui('explore.exploreCategories_7a09c')}
        className="flex flex-wrap items-center gap-2"
      >
        {EXPLORE_CATEGORIES.map(({ value, label }) => (
          <Button
            key={value}
            type="button"
            appearance={(selectedCategory ?? category) === value ? 'solid' : 'outline'}
            tone="neutral"
            aria-pressed={(selectedCategory ?? category) === value}
            onClick={() => changeCategory(value)}
            className="h-10 rounded-full px-5 shadow-none"
          >
            {ui(label)}
          </Button>
        ))}
      </div>
      <div ref={setContainer} className="min-w-0">
        {wide ? (
          <div className="grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] items-start gap-8">
            {issuesSection}
            {participationSection}
          </div>
        ) : (
          <Tabs
            value={tab}
            onValueChange={(value) => setTab(String(value))}
            appearance="underline"
            tone="neutral"
            size="lg"
          >
            <TabsList aria-label={ui('explore.discoveryViews')} className="w-full">
              <TabsTab value="issues" className="flex-1">
                {ui('explore.trendingTopics_7c784')}
              </TabsTab>
              <TabsTab value="participation" className="flex-1">
                {ui('explore.participateTab')}
              </TabsTab>
              <TabsIndicator />
            </TabsList>
            <div className="grid min-w-0 overflow-hidden">
              <TabsPanel value="issues" className="pt-3">
                {issuesSection}
              </TabsPanel>
              <TabsPanel value="participation" className="pt-3">
                {participationSection}
              </TabsPanel>
            </div>
          </Tabs>
        )}
      </div>
    </>
  );
}
