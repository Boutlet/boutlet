import type { HomePostsScope } from '~/lib/posts/home-posts.types';

export type LeaderboardView = 'all' | 'nearby';
export type LeaderboardQuery = {
  season: string | null;
  view: LeaderboardView;
  page: number;
};
export type LeaderboardSeason = {
  id: string;
  slug: string;
  title: string;
  status: 'SCHEDULED' | 'ACTIVE' | 'REVIEWING' | 'FINALIZED' | 'ARCHIVED';
  unitSymbol: string;
  unitDecimals: number;
  startsAt: string;
  submissionsEndAt: string;
};
export type LeaderboardEntry = {
  /** Competition rank: equal totals share rank (1, 1, 3). */
  rank: number;
  /** Stable position used to paginate and select neighboring rows. */
  position: number;
  tied: boolean;
  user: {
    id: string;
    handle: string;
    displayName: string;
    avatarUrl: string | null;
    avatarBlurhash: string | null;
  };
  /** Exact integer ledger units; never convert to a JS Number. */
  amountUnits: string;
  contributionCount: number;
  boutCount: number;
};
export type LeaderboardPageData = {
  scope: HomePostsScope;
  query: LeaderboardQuery;
  seasons: LeaderboardSeason[];
  season: LeaderboardSeason | null;
  entries: LeaderboardEntry[];
  myEntry: LeaderboardEntry | null;
  totalParticipants: number;
  pageSize: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  asOf: string;
};
