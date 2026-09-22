import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import {
  EXPLORE_CATEGORIES,
  type ExploreCategory,
  type ExploreData,
} from '~/lib/explore/explore.types';
import { EXPLORE_ISSUES_LIMIT } from '~/lib/explore/explore-filters';
import { useUiTranslation } from '~/lib/i18n';

import { ExploreIssues } from './explore-issues';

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
}: {
  data: Extract<ExploreData, { mode: 'browse' }>;
  loading: boolean;
  refreshing: boolean;
  reload: () => void;
  changeCategory: (category: ExploreCategory) => void;
}) {
  const ui = useUiTranslation();
  const { scope, category, issues, issuesFilters, issuesError } = data;
  const scopeKey = JSON.stringify([scope, category]);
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
            appearance={category === value ? 'solid' : 'outline'}
            tone="neutral"
            aria-pressed={category === value}
            onClick={() => changeCategory(value)}
            className="h-10 rounded-full px-5 shadow-none"
          >
            {ui(label)}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-8 @min-[880px]:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="explore-issues"
          className="min-w-0 space-y-4"
          aria-busy={loading}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="explore-issues" className="text-lg font-semibold tracking-tight">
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
          ) : issues && issuesFilters ? (
            <ExploreIssues
              key={scopeKey}
              scope={scope}
              filters={issuesFilters}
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
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="explore-bounties" className="space-y-4">
            <h2 id="explore-bounties" className="text-lg font-semibold tracking-tight">
              {ui('explore.bountiesToJoin_2b317')}
            </h2>
            <div className="flex min-h-44 items-center justify-center rounded-2xl border border-border-subtle bg-surface-raised px-5 py-10 text-center text-sm text-muted-foreground">
              {ui('explore.youLlBeAbleToJoinBountiesWhenSeason0_90fe6')}
            </div>
          </section>
          <section aria-labelledby="explore-discussions" className="space-y-4">
            <h2 id="explore-discussions" className="text-lg font-semibold tracking-tight">
              {ui('explore.whatDoYouThink_0cc4f')}
            </h2>
            <div className="flex min-h-44 items-center justify-center rounded-2xl border border-border-subtle bg-surface-raised px-5 py-8 text-center text-sm text-muted-foreground">
              {ui('explore.youLlBeAbleToJoinDiscussionsWhenSeason0_d330f')}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
