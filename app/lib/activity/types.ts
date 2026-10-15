import type { LeaderboardSeason } from '~/lib/leaderboard/types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

export type ActivityStatus =
  | 'draft'
  | 'submitted'
  | 'reviewing'
  | 'completed'
  | 'withdrawn';
export type ActivityQuery = {
  /** null selects the current/latest season; all also includes non-season participation. */
  season: string | null;
  tab: 'participation' | 'rewards';
  status: 'all' | ActivityStatus;
  page: number;
};
export type ActivityTarget = {
  kind: 'BOUT' | 'MISSION';
  title: string | null;
  href: string | null;
};
export type ActivityRewardTotal = {
  seasonId: string;
  seasonTitle: string;
  unitSymbol: string;
  unitDecimals: number;
  amountUnits: string;
};
export type ActivityDecision = {
  stage: 'PROVISIONAL' | 'FINAL';
  verdict: string;
  scoreBps: number;
  rationale: string | null;
  publishedAt: string;
};
export type ActivitySubmission = {
  id: string;
  bountyTitle: string | null;
  seasonId: string;
  seasonTitle: string;
  version: number;
  revisionVersion: number;
  submittedAt: string;
  isLatest: boolean;
  decision: ActivityDecision | null;
};
export type ActivityReward = ActivityRewardTotal & {
  id: string;
  finalizedAt: string;
  baseAmountUnits: string;
  adjustmentUnits: string;
  target: ActivityTarget;
  postTitle: string | null;
  postHref: string | null;
  submissionVersion: number | null;
  scoreBps: number | null;
  reason: string | null;
  adjustments: Array<{ id: string; deltaUnits: string; appliedAt: string }>;
};
export type ActivityEntry = {
  id: string;
  kind: 'signal' | 'draft';
  title: string | null;
  excerpt: string | null;
  href: string | null;
  resumeHref: string | null;
  status: ActivityStatus;
  updatedAt: string;
  target: ActivityTarget;
  revisionVersion: number | null;
  submissions: ActivitySubmission[];
  hasMoreSubmissions: boolean;
  rewardState: 'pending' | 'confirmed' | 'none' | 'notApplicable';
  rewards: ActivityReward[];
};
export type ActivityPageData = {
  scope: HomePostsScope;
  query: ActivityQuery;
  seasons: LeaderboardSeason[];
  season: LeaderboardSeason | null;
  summary: {
    participationCount: number;
    draftCount: number;
    inProgressCount: number;
    reviewingCount: number;
    confirmedRewardCount: number;
    rewardTotals: ActivityRewardTotal[];
  };
  entries: ActivityEntry[];
  rewards: ActivityReward[];
  totalCount: number;
  pageSize: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};
