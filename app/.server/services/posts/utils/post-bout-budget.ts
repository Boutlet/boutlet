import type { PostBoutContext } from '~/common/types/post-bout-context.types';

export type PublishedPostBoutBountyBudget = NonNullable<
  PostBoutContext['bountyBudget']
> & {
  version: 1;
  bountyId: string;
  boutId: string;
  missionId: string | null;
  publishedAt: string;
};

/** Parse announcement metadata only; callers must verify that its bounty is publicly eligible. */
export function readPublishedPostBoutBountyBudget(
  extra: unknown,
  target: { boutId: string; missionId: string | null },
  now: Date,
): PublishedPostBoutBountyBudget | null {
  const record = (value: unknown): Record<string, unknown> | null =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  const value = record(record(extra)?.adminBoutBountyBudget);
  if (
    !value ||
    value.version !== 1 ||
    typeof value.bountyId !== 'string' ||
    !value.bountyId ||
    value.bountyId.length > 32 ||
    value.boutId !== target.boutId ||
    value.missionId !== target.missionId ||
    typeof value.publishedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.publishedAt)) ||
    Date.parse(value.publishedAt) > now.getTime() ||
    typeof value.budgetUnits !== 'string' ||
    !/^[0-9]{1,78}$/.test(value.budgetUnits) ||
    !/[1-9]/.test(value.budgetUnits) ||
    BigInt(value.budgetUnits) > (1n << 256n) - 1n ||
    typeof value.unitDecimals !== 'number' ||
    !Number.isInteger(value.unitDecimals) ||
    value.unitDecimals < 0 ||
    value.unitDecimals > 18 ||
    typeof value.unitSymbol !== 'string' ||
    !value.unitSymbol.trim() ||
    value.unitSymbol.length > 32
  )
    return null;
  return {
    version: 1,
    bountyId: value.bountyId,
    ...target,
    publishedAt: value.publishedAt,
    budgetUnits: value.budgetUnits,
    unitSymbol: value.unitSymbol,
    unitDecimals: value.unitDecimals,
  };
}
