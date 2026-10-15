import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import { LeaderboardIcon } from '~/components/icons';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import { formatLeaderboardAmount } from '~/lib/leaderboard/queries';
import type {
  LeaderboardEntry,
  LeaderboardPageData,
  LeaderboardQuery,
  LeaderboardSeason,
} from '~/lib/leaderboard/types';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

function leaderboardHref(query: LeaderboardQuery, changes: Partial<LeaderboardQuery>) {
  const next = { ...query, ...changes };
  const params = new URLSearchParams();
  if (next.season) params.set('season', next.season);
  if (next.page > 1) params.set('page', String(next.page));
  return `?${params}`;
}

function DiscoverButton() {
  const ui = useUiTranslation();
  return (
    <Button appearance="soft" nativeButton={false} render={<Link to="/explore" />}>
      {ui('leaderboard.discover')}
      <ArrowRight aria-hidden="true" className="size-4" />
    </Button>
  );
}

function ContributorAvatar({ entry }: { entry: LeaderboardEntry }) {
  return (
    <Avatar
      size="md"
      className="size-8 shrink-0 @min-[540px]:size-9"
      src={entry.user.avatarUrl ?? undefined}
      alt=""
      aria-hidden="true"
      fallback={
        entry.user.avatarBlurhash ? (
          <AvatarBlurhash hash={entry.user.avatarBlurhash} />
        ) : (
          (entry.user.displayName || entry.user.handle).slice(0, 1)
        )
      }
    />
  );
}

function Rank({ entry }: { entry: LeaderboardEntry }) {
  const ui = useUiTranslation();
  return (
    <span className="tabular-nums">
      {entry.rank}
      {entry.tied && (
        <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">
          {ui('leaderboard.tied')}
        </span>
      )}
    </span>
  );
}

function Reward({
  entry,
  season,
  language,
}: {
  entry: LeaderboardEntry;
  season: LeaderboardSeason;
  language: string;
}) {
  return (
    <span className="tabular-nums">
      <span className="break-all">
        {formatLeaderboardAmount(entry.amountUnits, season.unitDecimals, language)}
      </span>{' '}
      <span className="inline-block text-[11px] font-normal text-muted-foreground">
        {season.unitSymbol}
      </span>
    </span>
  );
}

function MySeasonRank({
  data,
  season,
}: {
  data: LeaderboardPageData;
  season: LeaderboardSeason;
}) {
  const ui = useUiTranslation();
  const entry = data.myEntry;
  const count = (value: number) =>
    new Intl.NumberFormat(data.scope.language).format(value);
  return (
    <aside
      aria-label={ui('leaderboard.myRank')}
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-raised p-4 @min-[540px]:px-5"
    >
      {entry ? (
        <>
          <div className="flex min-w-0 items-center gap-3">
            <ContributorAvatar entry={entry} />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{ui('leaderboard.myRank')}</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums">
                {ui(
                  entry.tied ? 'leaderboard.myTiedRankValue' : 'leaderboard.myRankValue',
                  { rank: count(entry.rank) },
                )}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {ui('leaderboard.contributionSummary', {
                  count: count(entry.contributionCount),
                  bouts: count(entry.boutCount),
                })}
              </p>
            </div>
          </div>
          <div className="max-w-full min-w-0 flex-1 basis-36 text-right">
            <p className="text-lg font-semibold">
              <Reward entry={entry} season={season} language={data.scope.language} />
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {ui('leaderboard.reward')}
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="min-w-0 flex-1 basis-44">
            <h2 className="text-sm font-semibold">{ui('leaderboard.myRank')}</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {ui(
                data.scope.viewerId
                  ? 'leaderboard.noMyRank'
                  : 'leaderboard.loginDescription',
              )}
            </p>
          </div>
          {!data.scope.viewerId && (
            <Button
              size="sm"
              appearance="outline"
              tone="neutral"
              onClick={openLoginDialog}
            >
              {ui('leaderboard.login')}
            </Button>
          )}
        </>
      )}
    </aside>
  );
}

function RankingTable({
  data,
  season,
}: {
  data: LeaderboardPageData;
  season: LeaderboardSeason;
}) {
  const ui = useUiTranslation();
  const count = (value: number) =>
    new Intl.NumberFormat(data.scope.language).format(value);
  return (
    <table className="w-full table-fixed border-collapse text-left text-sm">
      <caption className="sr-only">
        {ui('leaderboard.tableCaption', { season: season.title })}
      </caption>
      <thead className="text-[11px] text-muted-foreground">
        <tr className="border-b border-border-subtle">
          <th
            scope="col"
            className="w-11 px-1 py-3 text-center font-normal @min-[540px]:w-14"
          >
            {ui('leaderboard.rank')}
          </th>
          <th scope="col" className="px-2 py-3 font-normal">
            {ui('leaderboard.contributor')}
          </th>
          <th
            scope="col"
            className="hidden w-24 px-2 py-3 text-right font-normal @min-[660px]:table-cell"
          >
            {ui('leaderboard.contributions')}
          </th>
          <th
            scope="col"
            className="w-[35%] px-2 py-3 text-right font-normal @min-[660px]:w-[28%]"
          >
            {ui('leaderboard.reward')}
          </th>
        </tr>
      </thead>
      <tbody>
        {data.entries.map((entry) => {
          const mine = entry.user.id === data.scope.viewerId;
          return (
            <tr
              key={entry.user.id}
              className={
                mine
                  ? 'border-b border-brand-border bg-brand-soft'
                  : 'border-b border-border-subtle'
              }
            >
              <td className="px-1 py-4 text-center text-muted-foreground">
                <Rank entry={entry} />
              </td>
              <th scope="row" className="min-w-0 px-2 py-4 font-normal">
                <Link
                  to={userProfilePath(entry.user.handle)}
                  className="flex min-w-0 items-center gap-2 rounded-md outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring @min-[540px]:gap-3"
                >
                  <ContributorAvatar entry={entry} />
                  <span className="min-w-0">
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate font-semibold">
                        {entry.user.displayName || entry.user.handle}
                      </span>
                      {mine && (
                        <span className="shrink-0 text-[10px] text-brand-text">
                          {ui('leaderboard.you')}
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      @{entry.user.handle}
                    </span>
                    <span className="mt-1 block text-[10px] text-muted-foreground @min-[660px]:hidden">
                      {ui('leaderboard.shortContributions', {
                        count: count(entry.contributionCount),
                      })}
                    </span>
                  </span>
                </Link>
              </th>
              <td className="hidden px-2 py-4 text-right tabular-nums @min-[660px]:table-cell">
                {count(entry.contributionCount)}
              </td>
              <td className="px-2 py-4 text-right font-semibold">
                <Reward entry={entry} season={season} language={data.scope.language} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function EmptyRanking({ kind }: { kind: 'season' | 'settlement' }) {
  const ui = useUiTranslation();
  return (
    <div className="flex min-h-72 flex-col items-center justify-center border-t border-border-subtle px-4 py-12 text-center">
      <LeaderboardIcon className="mb-5 size-8 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-base font-semibold">{ui(`leaderboard.empty_${kind}_title`)}</h2>
      <p className="mt-2 mb-5 max-w-sm text-sm leading-6 text-muted-foreground">
        {ui(`leaderboard.empty_${kind}_description`)}
      </p>
      <DiscoverButton />
    </div>
  );
}

export function LeaderboardContent({
  data,
  loading = false,
  onSeasonChange,
}: {
  data: LeaderboardPageData;
  loading?: boolean;
  onSeasonChange: (season: string) => void;
}) {
  const ui = useUiTranslation();
  const query = { ...data.query, season: data.season?.slug ?? data.query.season };
  const emptyKind = data.season ? 'settlement' : 'season';
  return (
    <div className="space-y-6" aria-busy={loading}>
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="shrink-0 text-2xl font-bold tracking-tight">
            {ui('leaderboard.title')}
          </h1>
          <div className="ml-auto flex max-w-full min-w-0 flex-wrap items-center justify-end gap-3 text-xs">
            {data.seasons.length > 1 ? (
              <label className="flex max-w-full min-w-0 items-center gap-2">
                <span className="sr-only">{ui('leaderboard.selectSeason')}</span>
                <select
                  aria-label={ui('leaderboard.selectSeason')}
                  value={data.season?.slug ?? ''}
                  onChange={(event) => onSeasonChange(event.target.value)}
                  className="max-w-full rounded-lg border border-border-subtle bg-surface-raised px-2 py-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {!data.season && (
                    <option value="" disabled>
                      {ui('leaderboard.selectSeason')}
                    </option>
                  )}
                  {data.seasons.map((season) => (
                    <option key={season.id} value={season.slug}>
                      {season.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              data.season && (
                <span className="min-w-0 text-right font-semibold break-words">
                  {data.season.title}
                </span>
              )
            )}
            {data.season && (
              <span className="inline-flex items-center gap-1.5 text-brand-text">
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                {ui(`leaderboard.status_${data.season.status}`)}
              </span>
            )}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{ui('leaderboard.subtitle')}</p>
      </header>
      {data.season && <MySeasonRank data={data} season={data.season} />}
      <div className="space-y-4">
        <div className={loading ? 'opacity-60' : undefined}>
          {data.season && data.entries.length ? (
            <RankingTable data={data} season={data.season} />
          ) : (
            <EmptyRanking kind={emptyKind} />
          )}
        </div>
        {data.season && (data.hasPreviousPage || data.hasNextPage) && (
          <nav
            aria-label={ui('leaderboard.pagination')}
            className="flex items-center justify-between gap-3"
          >
            <Button
              size="sm"
              appearance="outline"
              tone="neutral"
              disabled={!data.hasPreviousPage || loading}
              nativeButton={false}
              render={
                <Link
                  to={leaderboardHref(query, {
                    page: Math.max(1, data.query.page - 1),
                  })}
                  preventScrollReset
                />
              }
            >
              <ChevronLeft aria-hidden="true" />
              {ui('leaderboard.previous')}
            </Button>
            <span className="text-xs text-muted-foreground tabular-nums">
              {ui('leaderboard.page', {
                page: data.query.page,
                pages: Math.ceil(data.totalParticipants / data.pageSize),
              })}
            </span>
            <Button
              size="sm"
              appearance="outline"
              tone="neutral"
              disabled={!data.hasNextPage || loading}
              nativeButton={false}
              render={
                <Link
                  to={leaderboardHref(query, { page: data.query.page + 1 })}
                  preventScrollReset
                />
              }
            >
              {ui('leaderboard.next')}
              <ChevronRight aria-hidden="true" />
            </Button>
          </nav>
        )}
      </div>
    </div>
  );
}

export function LeaderboardError({
  retry,
  loading = false,
  unavailable = false,
}: {
  retry: () => void;
  unavailable?: boolean;
  loading?: boolean;
}) {
  const ui = useUiTranslation();
  return (
    <div role="alert" className="space-y-3 py-16 text-center">
      <LeaderboardIcon
        className="mx-auto size-8 text-muted-foreground"
        aria-hidden="true"
      />
      <h1 className="text-base font-semibold">
        {ui(unavailable ? 'leaderboard.unavailableTitle' : 'leaderboard.errorTitle')}
      </h1>
      <p className="text-sm text-muted-foreground">
        {ui(
          unavailable
            ? 'leaderboard.unavailableDescription'
            : 'leaderboard.errorDescription',
        )}
      </p>
      {unavailable ? (
        <Button
          appearance="outline"
          tone="neutral"
          nativeButton={false}
          render={<Link to="/leaderboard" />}
        >
          {ui('leaderboard.backToLeaderboard')}
        </Button>
      ) : (
        <Button appearance="outline" tone="neutral" loading={loading} onClick={retry}>
          {ui('leaderboard.retry')}
        </Button>
      )}
    </div>
  );
}
