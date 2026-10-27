/** Home-only ranking constants. Other discovery surfaces retain their score contract. */
export const HOME_DAILY_DECAY = 0.72;
export const HOME_WEEKLY_DECAY = 0.45;
export const HOME_FRESH_DAYS = 3;

export function homeAgeWeight(ageDays: number) {
  const age = Math.max(0, ageDays);
  return (
    HOME_DAILY_DECAY ** Math.min(age, 7) * HOME_WEEKLY_DECAY ** (Math.max(0, age - 7) / 7)
  );
}

/** Mirrors the snapshot SQL; no clock, source reads or viewer state are implicit. */
export function homeRecommendedScore(
  counters: {
    reactionCount?: number;
    commentCount?: number;
    readCount?: number;
    viewCount?: number;
  },
  publishedAt: Date,
  asOf: Date,
  quality?: number,
) {
  const bounded = (value: number | undefined, max: number) =>
    Math.min(max, Math.max(0, Number.isFinite(value) ? value! : 0));
  const engagement =
    quality ??
    4 * Math.log1p(bounded(counters.reactionCount, 10_000)) +
      3 * Math.log1p(bounded(counters.commentCount, 10_000)) +
      2 * Math.log1p(bounded(counters.readCount, 100_000)) +
      0.15 * Math.log1p(bounded(counters.viewCount, 1_000_000));
  const age = Math.max(0, (asOf.getTime() - publishedAt.getTime()) / 86_400_000);
  return engagement * homeAgeWeight(age) + 2 * Math.exp(-age / 2);
}
