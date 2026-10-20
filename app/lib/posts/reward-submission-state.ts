import type { PostBoutContext } from '~/common/types/post-bout-context.types';

/** Reward intake closes independently from permission to publish a participation Post. */
export type RewardSubmissionSource = {
  submissionsCloseAt: string;
  seasonSubmissionsEndAt?: string;
  status?: string;
  season?: { status: string; submissionsEndAt: string };
};

export function rewardSubmissionDeadline(
  source: RewardSubmissionSource | null | undefined,
) {
  if (!source) return null;
  const dates = [
    source.submissionsCloseAt,
    source.seasonSubmissionsEndAt,
    source.season?.submissionsEndAt,
  ]
    .filter((date): date is string => Boolean(date))
    .map(Date.parse)
    .filter(Number.isFinite);
  return dates.length ? Math.min(...dates) : null;
}

export function isRewardSubmissionClosed(
  source: RewardSubmissionSource | null | undefined,
  now: number,
): boolean {
  if (!source) return false;
  if (['REVIEWING', 'FINALIZING', 'FINALIZED', 'CLOSED'].includes(source.status ?? ''))
    return true;
  if (['REVIEWING', 'FINALIZED', 'ARCHIVED'].includes(source.season?.status ?? ''))
    return true;
  const deadline = rewardSubmissionDeadline(source);
  return deadline !== null && Number.isFinite(now) && now >= deadline;
}

/** A Signal's parent reward must never be presented as that Signal's own eligibility. */
export function postRewardSubmissionSource(
  context: PostBoutContext | null | undefined,
): RewardSubmissionSource | null {
  if (!context || context.role === 'SIGNAL') return null;
  if (!context.round) {
    const budget = context.bountyBudget;
    // Public budget announcements can outlive the displayed recruitment round.
    // Legacy amounts contain no intake status and must not imply an open reward.
    if (!budget || (!budget.status && !budget.submissionsCloseAt)) return null;
    return {
      status: budget.status,
      submissionsCloseAt: budget.submissionsCloseAt ?? '',
    };
  }
  return {
    ...context.round,
    season:
      context.rewardInfo?.id === context.round.id ? context.rewardInfo.season : undefined,
  };
}
