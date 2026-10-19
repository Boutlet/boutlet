export type ParticipationRankingCandidate = {
  id: string;
  reactionCount: number;
  commentCount: number;
  publishedAt: Date | null;
  qualityScoreBps?: number | null;
};

function nonnegativeCount(value: number) {
  return Number.isFinite(value) && value > 0
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.floor(value))
    : 0;
}

function weightedEngagement(candidate: ParticipationRankingCandidate) {
  return (
    nonnegativeCount(candidate.reactionCount) +
    2 * nonnegativeCount(candidate.commentCount)
  );
}

/** Missing evaluation is neutral; an evaluated zero must retain its penalty.
 * Engagement helps unevaluated contributions surface, but cannot outweigh
 * the entire quality component through volume alone. */
export function participationRecommendationScore(
  candidate: ParticipationRankingCandidate,
) {
  const value = candidate.qualityScoreBps;
  const qualityScoreBps =
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10000
      ? value
      : 5000;
  return (
    (70 * qualityScoreBps) / 10000 +
    Math.min(30, 6 * Math.log2(1 + weightedEngagement(candidate)))
  );
}

function publishedTime(candidate: ParticipationRankingCandidate) {
  const value = candidate.publishedAt?.getTime();
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : Number.NEGATIVE_INFINITY;
}

/** Date only breaks recommendation ties; arrival order must not reorder cards. */
export function compareParticipationRecommendation(
  a: ParticipationRankingCandidate,
  b: ParticipationRankingCandidate,
) {
  const score = participationRecommendationScore(b) - participationRecommendationScore(a);
  if (score !== 0) return score;
  const engagement = weightedEngagement(b) - weightedEngagement(a);
  if (engagement !== 0) return engagement;
  const aTime = publishedTime(a);
  const bTime = publishedTime(b);
  if (aTime !== bTime) return aTime > bTime ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
