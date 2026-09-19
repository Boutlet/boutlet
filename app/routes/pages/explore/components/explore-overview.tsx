import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import {
  EXPLORE_CATEGORIES,
  type ExploreCategory,
  type ExploreData,
} from '~/lib/explore/explore.types';
import { EXPLORE_ISSUES_LIMIT } from '~/lib/explore/explore-filters';

import { ExploreIssues } from './explore-issues';

function ExploreIssuesSkeleton() {
  return (
    <div
      role="status"
      aria-label="관심이 모이는 이슈 불러오는 중"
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
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground"
    >
      <p>이야기를 불러오지 못했어요. 다시 시도해 주세요.</p>
      <Button
        appearance="outline"
        tone="neutral"
        size="sm"
        onClick={reload}
        loading={loading}
      >
        다시 시도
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
  const { scope, category, issues, issuesFilters, issuesError } = data;
  const scopeKey = JSON.stringify([scope, category]);
  return (
    <>
      <div
        role="group"
        aria-label="탐색 카테고리"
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
            {label}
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
              관심이 모이는 이슈
            </h2>
            <span className="text-xs text-muted-foreground">3일 단위 추천</span>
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
              emptyMessage="아직 관심이 모이는 이슈가 없습니다."
            />
          ) : (
            <p className="border-y border-border-subtle px-4 py-14 text-center text-sm text-muted-foreground">
              아직 관심이 모이는 이슈가 없습니다.
            </p>
          )}
        </section>
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="explore-bounties" className="space-y-4">
            <h2 id="explore-bounties" className="text-lg font-semibold tracking-tight">
              참여할 바운티
            </h2>
            <div className="flex min-h-44 items-center justify-center rounded-2xl border border-border-subtle bg-surface-raised px-5 py-10 text-center text-sm text-muted-foreground">
              Season 0가 시작되면 바운티를 참여할 수 있습니다.
            </div>
          </section>
          <section aria-labelledby="explore-discussions" className="space-y-4">
            <h2 id="explore-discussions" className="text-lg font-semibold tracking-tight">
              어떻게 생각해요?
            </h2>
            <div className="flex min-h-44 items-center justify-center rounded-2xl border border-border-subtle bg-surface-raised px-5 py-8 text-center text-sm text-muted-foreground">
              Season 0가 시작되면 토론을 참여할 수 있습니다.
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
