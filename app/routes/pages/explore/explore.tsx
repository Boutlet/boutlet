import { useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import {
  Form,
  type HeadersFunction,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import { exploreLoader } from '~/.server/controllers/explore/explore.controller';
import { PageSeo } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { EXPLORE_CATEGORIES, type ExploreCategory } from '~/lib/explore/explore.types';
import { EXPLORE_QUERY_MAX_LENGTH } from '~/lib/explore/explore-filters';

import type { Route } from './+types/explore';
import { ExploreDiscoveryFeed } from './components/explore-discovery-feed';
import { ExploreIssues } from './components/explore-issues';

export const loader = (args: Route.LoaderArgs) => exploreLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});

const SUGGESTED_SEARCHES = ['AI', 'Web3', '프로젝트', '개발'];

function ExploreIssuesSkeleton() {
  return (
    <div
      role="status"
      aria-label="관심이 모이는 이슈 불러오는 중"
      className="divide-y divide-border-subtle border-y border-border-subtle"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} aria-hidden="true" className="space-y-3 py-6">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

function ExploreDiscoverySkeleton() {
  return (
    <div
      role="status"
      aria-label="채널 대표 글 불러오는 중"
      className="grid grid-cols-1 gap-4 @min-[616px]:grid-cols-2 @min-[1040px]:grid-cols-3"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-4 rounded-2xl border border-border-subtle p-5"
        >
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-24 w-full" />
        </div>
      ))}
    </div>
  );
}

function ExploreError({ reload, loading }: { reload: () => void; loading: boolean }) {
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

export default function ExplorePage({ loaderData }: Route.ComponentProps) {
  const {
    scope,
    category,
    query,
    issues,
    issuesFilters,
    issuesError,
    discoveries,
    discoveryErrors,
  } = loaderData;
  const root = useRootLoaderData();
  const client = useQueryClient();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const [searchParams, setSearchParams] = useSearchParams();
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  const changingFilters =
    navigation.state !== 'idle' && navigation.location?.pathname === '/explore';
  const loading = !matchesViewer || changingFilters;
  const refreshing = revalidator.state !== 'idle';
  const reload = useCallback(() => {
    void client.invalidateQueries({ queryKey: ['lists', 'posts', scope] });
    void revalidator.revalidate();
  }, [client, revalidator, scope]);
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);
  const changeCategory = (value: ExploreCategory) => {
    const params = new URLSearchParams(searchParams);
    if (value === 'all') params.delete('category');
    else params.set('category', value);
    setSearchParams(params, { preventScrollReset: true });
  };
  const searchFor = (value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set('q', value);
    else params.delete('q');
    setSearchParams(params, { preventScrollReset: true });
  };
  const visibleDiscoveries = discoveries.filter(({ page }) => page.items.length > 0);
  const scopeKey = JSON.stringify([scope, category, query]);

  return (
    <section aria-label="탐색" className="@container mx-auto min-w-0 space-y-8">
      <PageSeo
        title="탐색"
        description="관심이 모이는 이슈와 여러 채널의 새로운 이야기를 발견해 보세요."
        locale={scope.language}
        robots={query ? 'noindex,follow' : undefined}
      />
      <div className="space-y-4">
        <Form
          method="get"
          action="/explore"
          role="search"
          preventScrollReset
          className="flex items-center gap-2 rounded-2xl border border-border bg-surface-raised p-2 pl-4 focus-within:border-brand-border focus-within:ring-2 focus-within:ring-brand-ring sm:gap-3 sm:p-3 sm:pl-5"
        >
          <Search
            aria-hidden="true"
            className="size-5 shrink-0 text-brand-text"
            strokeWidth={1.75}
          />
          {category !== 'all' && <input type="hidden" name="category" value={category} />}
          <Input
            key={query}
            name="q"
            type="search"
            aria-label="포스트 검색"
            placeholder="이슈·주제·포스트 검색"
            defaultValue={query}
            maxLength={EXPLORE_QUERY_MAX_LENGTH}
            autoComplete="off"
            className="h-11 rounded-none border-0 bg-transparent px-1 font-normal shadow-none hover:border-transparent focus:border-transparent focus-visible:ring-0 sm:text-base"
          />
          <Button
            type="submit"
            appearance="soft"
            tone="brand"
            className="h-11 shrink-0 px-4 sm:px-5"
            loading={changingFilters}
          >
            검색
          </Button>
        </Form>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-muted-foreground sm:text-sm">
          <span>추천 검색</span>
          {SUGGESTED_SEARCHES.map((keyword) => (
            <button
              key={keyword}
              type="button"
              onClick={() => searchFor(keyword)}
              className="rounded-sm py-1 outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
            >
              {keyword}
            </button>
          ))}
        </div>
      </div>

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

      {query && (
        <div
          className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
          role="status"
        >
          <span className="min-w-0 wrap-anywhere">“{query}” 검색 결과</span>
          <Button
            appearance="ghost"
            tone="neutral"
            size="sm"
            onClick={() => searchFor('')}
          >
            검색 초기화
          </Button>
        </div>
      )}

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
            <span className="text-xs text-muted-foreground">주간 추천</span>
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
              emptyMessage={
                query
                  ? '검색어와 일치하는 이야기가 없습니다.'
                  : '아직 관심이 모이는 이슈가 없습니다.'
              }
            />
          ) : (
            <p className="border-y border-border-subtle px-4 py-14 text-center text-sm text-muted-foreground">
              {query
                ? '검색어와 일치하는 이야기가 없습니다.'
                : '아직 관심이 모이는 이슈가 없습니다.'}
            </p>
          )}
        </section>
        <section aria-labelledby="explore-bounties" className="min-w-0 space-y-4">
          <h2 id="explore-bounties" className="text-lg font-semibold tracking-tight">
            참여할 바운티
          </h2>
          <div className="flex min-h-44 items-center justify-center rounded-2xl border border-border-subtle bg-surface-raised px-5 py-10 text-center text-sm text-muted-foreground">
            아직 참여할 바운티가 없습니다.
          </div>
        </section>
      </div>

      <section aria-labelledby="explore-discussions" className="space-y-4">
        <h2 id="explore-discussions" className="text-lg font-semibold tracking-tight">
          소식에서 토론으로
        </h2>
        <div className="flex min-h-32 items-center justify-center rounded-2xl border border-border-subtle bg-surface-raised px-5 py-8 text-center text-sm text-muted-foreground">
          아직 소식에서 시작된 토론이 없습니다.
        </div>
      </section>

      <section
        aria-labelledby="explore-discoveries"
        className="space-y-4"
        aria-busy={loading}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="explore-discoveries" className="text-lg font-semibold tracking-tight">
            주제 너머에서 발견한 글
          </h2>
          <span className="text-xs text-muted-foreground">채널별 추천 글</span>
        </div>
        {loading ? (
          <ExploreDiscoverySkeleton />
        ) : (
          <>
            {visibleDiscoveries.length > 0 ? (
              <ExploreDiscoveryFeed
                key={scopeKey}
                scope={scope}
                discoveries={visibleDiscoveries}
                reload={reload}
              />
            ) : discoveryErrors.length === 0 ? (
              <p className="rounded-2xl border border-border-subtle px-5 py-14 text-center text-sm text-muted-foreground">
                {query
                  ? '검색어와 일치하는 채널의 글이 없습니다.'
                  : '아직 발견할 글이 없습니다. 새로운 이야기를 기다려 주세요.'}
              </p>
            ) : null}
            {discoveryErrors.length > 0 && (
              <ExploreError reload={reload} loading={refreshing} />
            )}
          </>
        )}
      </section>
    </section>
  );
}

export function ErrorBoundary() {
  const revalidator = useRevalidator();
  return (
    <section aria-label="탐색" className="py-12">
      <ExploreError
        reload={() => void revalidator.revalidate()}
        loading={revalidator.state !== 'idle'}
      />
    </section>
  );
}
