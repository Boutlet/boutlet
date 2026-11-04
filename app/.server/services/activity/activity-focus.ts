import { Prisma } from '@prisma/client';

import { ACTIVITY_PAGE_SIZE } from '~/lib/activity/queries';
import type { ActivityQuery, ActivityStatus } from '~/lib/activity/types';

export class ActivityTargetNotFoundError extends Error {}
type Reader = Pick<Prisma.TransactionClient, '$queryRaw'>;
export type ActivityFocusTarget = {
  seasonId: string;
  entryId?: string;
  submissionId?: string;
  rewardId?: string;
};

/** Notification links carry no trusted viewer, status, season or page. Resolve the
 * immutable beneficiary ownership inside the activity transaction before loading any text. */
export async function findActivityFocus(
  tx: Reader,
  viewerId: string,
  query: ActivityQuery,
): Promise<ActivityFocusTarget | null> {
  if (query.submissionId) {
    const rows = await tx.$queryRaw<
      Array<{ seasonId: string; entryId: string }>
    >(Prisma.sql`
      SELECT s."seasonId", sv."signalId" AS "entryId"
      FROM bounty_submissions s
      JOIN bounty_submission_versions sv ON sv."submissionId" = s.id AND sv.version = s."latestVersion"
      JOIN season_participants participant ON participant.id = s."participantId" AND participant."seasonId" = s."seasonId"
        AND sv."participantId" = participant.id AND participant."responsibleActorId" = sv."beneficiaryActorId"
      JOIN bout_actors owner ON owner.id = sv."beneficiaryActorId" AND owner."userId" = ${viewerId}
      WHERE s.id = ${query.submissionId} LIMIT 1`);
    if (!rows[0]) throw new ActivityTargetNotFoundError();
    return { ...rows[0], submissionId: query.submissionId };
  }
  if (query.rewardId) {
    const rows = await tx.$queryRaw<Array<{ seasonId: string }>>(Prisma.sql`
      SELECT r."seasonId" FROM rewards r
      JOIN bout_actors owner ON owner.id = r."beneficiaryActorId" AND owner."userId" = ${viewerId}
      WHERE r.id = ${query.rewardId} AND r.status = 'FINALIZED' AND r."sourceKind" = 'CONTRIBUTION' LIMIT 1`);
    if (!rows[0]) throw new ActivityTargetNotFoundError();
    return { ...rows[0], rewardId: query.rewardId };
  }
  return null;
}

/** Rank using the exact list predicates and ordering, so even a target beyond the
 * first page is reached. The live status wins over an old notification's stage. */
export async function locateActivityFocus(
  tx: Reader,
  focus: ActivityFocusTarget,
  activitySql: Prisma.Sql,
  rewardSql: Prisma.Sql,
): Promise<Pick<ActivityQuery, 'tab' | 'status' | 'page'>> {
  if (focus.rewardId) {
    const rows = await tx.$queryRaw<
      Array<{ position: bigint }>
    >(Prisma.sql`${rewardSql}, ranked_targets AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY "finalizedAt" DESC, id ASC) AS position
      FROM effective_rewards WHERE amount >= 0
    ) SELECT position FROM ranked_targets WHERE id = ${focus.rewardId}`);
    if (!rows[0]) throw new ActivityTargetNotFoundError();
    return { tab: 'rewards', status: 'all', page: pageFor(rows[0].position) };
  }
  const rows = await tx.$queryRaw<
    Array<{ status: ActivityStatus; position: bigint }>
  >(Prisma.sql`${activitySql}, ranked_targets AS (
    SELECT id, kind, status, ROW_NUMBER() OVER (PARTITION BY status ORDER BY "updatedAt" DESC, kind ASC, id ASC) AS position
    FROM activity_rows
  ) SELECT status, position FROM ranked_targets WHERE kind = 'signal' AND id = ${focus.entryId}`);
  if (!rows[0]) throw new ActivityTargetNotFoundError();
  return {
    tab: 'participation',
    status: rows[0].status,
    page: pageFor(rows[0].position),
  };
}
function pageFor(position: bigint): number {
  const value = Number(position);
  if (!Number.isSafeInteger(value) || value < 1) throw new ActivityTargetNotFoundError();
  return Math.ceil(value / ACTIVITY_PAGE_SIZE);
}
