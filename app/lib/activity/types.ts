import type { ChoiceContext } from '~/common/choices/participation-choice';
import type { LeaderboardSeason } from '~/lib/leaderboard/types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

export type ActivityStatus =
  | 'draft'
  | 'submitted'
  | 'reviewing'
  | 'results'
  | 'completed'
  | 'withdrawn';
export type ActivityQuery = {
  /** null selects the current/latest season; all also includes non-season participation. */
  season: string | null;
  tab: 'participation' | 'rewards';
  status: 'all' | ActivityStatus;
  page: number;
  /** Notification target; resolved against the authenticated viewer on the server. */
  submissionId?: string;
  rewardId?: string;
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
  id: string;
  appealDeadlineAt: string | null;
  stage: 'PROVISIONAL' | 'FINAL';
  verdict: string;
  scoreBps: number;
  rationale: string | null;
  publishedAt: string;
};
export type ActivityAppeal = {
  id: string;
  decisionId: string;
  reason: string;
  status: 'OPEN' | 'REVIEWING' | 'UPHELD' | 'OVERTURNED' | 'REJECTED';
  createdAt: string;
  resolvedAt: string | null;
  resolution: string | null;
};
export type ActivitySubmission = {
  choice?: ChoiceContext | null;
  id: string;
  submissionId: string;
  reviewsCloseAt: string;
  projectedReward: ActivityRewardTotal | null;
  canAppeal: boolean;
  appealUnavailableReason:
    | 'notLatest'
    | 'notPublished'
    | 'reviewOpen'
    | 'final'
    | 'deadlinePassed'
    | 'alreadyAppealed'
    | 'withdrawn'
    | null;
  appeal: ActivityAppeal | null;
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
  choice?: ChoiceContext | null;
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
  focus?: { entryId?: string; submissionId?: string; rewardId?: string } | null;
  nextTransitionAt?: string | null;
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
    /** Reviewed, approved awards awaiting settlement; never added to the payable ledger. */
    provisionalRewardTotals: ActivityRewardTotal[];
    /** Season-wide counts, independent of the selected tab, filter and page. */
    statusCounts: Record<ActivityQuery['status'], number>;
  };
  entries: ActivityEntry[];
  rewards: ActivityReward[];
  totalCount: number;
  pageSize: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};
