/** V3 paid-post revenue and idle curator-reserve policy. */
export type CurationRevenuePolicy = {
  version: 2;
  creatorBps: 9000;
  curatorBps: 700;
  platformBps: 300;
  reserveReleaseDurationSeconds: 604800;
};

export const CURATION_REVENUE_POLICY: CurationRevenuePolicy = {
  version: 2,
  creatorBps: 9000,
  curatorBps: 700,
  platformBps: 300,
  reserveReleaseDurationSeconds: 604800,
};

export function isCurrentCurationRevenuePolicy(
  value: unknown,
): value is CurationRevenuePolicy {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const policy = value as Record<string, unknown>;
  return (
    policy.version === CURATION_REVENUE_POLICY.version &&
    policy.creatorBps === CURATION_REVENUE_POLICY.creatorBps &&
    policy.curatorBps === CURATION_REVENUE_POLICY.curatorBps &&
    policy.platformBps === CURATION_REVENUE_POLICY.platformBps &&
    policy.reserveReleaseDurationSeconds ===
      CURATION_REVENUE_POLICY.reserveReleaseDurationSeconds
  );
}
