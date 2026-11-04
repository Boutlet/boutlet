import { Prisma } from '@prisma/client';

import { reviewedRewardProjectionSql } from '../rewards/reviewed-reward-projection';

/** Calculate global competition once, then return private, season-wide pending
 * totals plus the few decision amounts needed by the current activity page. */
export function activityReviewedRewardsSql(
  viewerId: string,
  seasonIds: string[],
  decisionIds: string[],
  now: Date,
) {
  return Prisma.sql`${reviewedRewardProjectionSql(seasonIds, now)}, viewer_reviewed AS (
    SELECT * FROM reviewed_capped WHERE "beneficiaryActorId" IN
      (SELECT id FROM bout_actors WHERE "userId" = ${viewerId})
  )
  SELECT 'total' AS kind, "seasonId", NULL::text AS "decisionId",
    SUM(amount)::text AS "amountUnits"
  FROM viewer_reviewed GROUP BY "seasonId" HAVING SUM(amount) > 0
  UNION ALL
  SELECT 'entry' AS kind, "seasonId", "decisionId", amount::text AS "amountUnits"
  FROM viewer_reviewed WHERE ${
    decisionIds.length
      ? Prisma.sql`"decisionId" IN (${Prisma.join(decisionIds)})`
      : Prisma.sql`FALSE`
  }`;
}

/** Only recorded submission seasons count. Free participation is visible in All. */
export function activityRowsSql(
  viewerId: string,
  seasonIds: string[],
  all: boolean,
  now: Date,
) {
  const seasons = seasonIds.length ? Prisma.join(seasonIds) : Prisma.sql`NULL`;
  return Prisma.sql`
    WITH relevant_versions AS (
      SELECT sv.id, sv."signalId", sv.version, sv."submittedAt", s."latestVersion", s.status, s."withdrawnAt",
        b."submissionsCloseAt", b."reviewsCloseAt", latest."appealDeadlineAt",
        (latest.stage = 'FINAL' AND latest.verdict <> 'MANUAL_REVIEW'
          AND latest."publishedAt" <= ${now} AND latest."redactedAt" IS NULL) AS completed,
        (latest.stage = 'PROVISIONAL' AND latest.verdict <> 'MANUAL_REVIEW'
          AND latest."evaluatedSignalRevisionId" = sv."signalRevisionId"
          AND latest."publishedAt" <= ${now} AND latest."redactedAt" IS NULL
          AND b."submissionsCloseAt" <= ${now} AND b."reviewsCloseAt" <= ${now}) AS results
      FROM bounty_submission_versions sv JOIN bounty_submissions s ON s.id = sv."submissionId"
      JOIN bounties b ON b.id = s."bountyId" AND b."seasonId" = s."seasonId"
      JOIN season_participants participant ON participant.id = s."participantId" AND participant."seasonId" = s."seasonId"
        AND sv."participantId" = participant.id AND participant."responsibleActorId" = sv."beneficiaryActorId"
      JOIN bout_actors owner ON owner.id = sv."beneficiaryActorId" AND owner."userId" = ${viewerId}
      -- Pick the latest decision before checking publication. A newer private,
      -- redacted or manual-review decision must not revive an older result.
      LEFT JOIN LATERAL (
        SELECT d.* FROM evaluation_decisions d WHERE d."submissionId" = s.id
        ORDER BY d.version DESC LIMIT 1
      ) latest ON latest."submissionVersionId" = sv.id
      WHERE s."seasonId" IN (${seasons})
    ), latest_versions AS (
      SELECT DISTINCT ON ("signalId") * FROM relevant_versions
      WHERE version = "latestVersion" ORDER BY "signalId", "submittedAt" DESC, id DESC
    ), activity_rows AS (
      SELECT s.id, 'signal' AS kind, COALESCE(v."submittedAt", s."createdAt") AS "updatedAt",
        CASE WHEN s.status <> 'ACTIVE' OR p.id IS NULL OR p.status = 'DELETED' OR p."deletedAt" IS NOT NULL OR v.status = 'WITHDRAWN' OR v."withdrawnAt" IS NOT NULL THEN 'withdrawn'
          WHEN v.completed THEN 'completed'
          WHEN v.results THEN 'results'
          WHEN v.status IN ('REVIEWING','PROVISIONAL','APPEALED','ACCEPTED','REJECTED') THEN 'reviewing'
          ELSE 'submitted' END AS status
      FROM signals s JOIN bout_actors actor ON actor.id = s."authorActorId"
      LEFT JOIN posts p ON p.id = s."postId"
      LEFT JOIN latest_versions v ON v."signalId" = s.id
      WHERE (actor."userId" = ${viewerId} AND ${all}) OR EXISTS (SELECT 1 FROM relevant_versions historical WHERE historical."signalId" = s.id)
      UNION ALL
      SELECT d.id, 'draft', p."updatedAt", 'draft'
      FROM compose_draft_slots d JOIN posts p ON p.id = d."activePostId"
      WHERE d."userId" = ${viewerId} AND d.kind = 'SIGNAL'
        AND p."authorId" = ${viewerId} AND p.status = 'DRAFT' AND p."deletedAt" IS NULL
        AND (${all} OR EXISTS (SELECT 1 FROM bounties b WHERE b.id = d."rewardContext"->>'bountyId' AND b."seasonId" IN (${seasons})))
    )`;
}

/** The private ledger uses the leaderboard's finalized contribution/net amount
 * policy. Ownership remains historical: current actor affiliation is not a claim. */
export function effectiveActivityRewardsSql(viewerId: string, seasonIds: string[]) {
  const seasons = seasonIds.length ? Prisma.join(seasonIds) : Prisma.sql`NULL`;
  return Prisma.sql`
    WITH effective_rewards AS (
      SELECT r.id, r."seasonId", r."finalizedAt", r."allocationId",
        r."amountUnits" + COALESCE(adjustments.delta, 0) AS amount
      FROM rewards r
      JOIN bout_actors actor ON actor.id = r."beneficiaryActorId" AND actor."userId" = ${viewerId}
      JOIN season_participants p ON p.id = r."participantId" AND p."seasonId" = r."seasonId"
        AND p."responsibleActorId" = r."beneficiaryActorId"
      JOIN bounty_allocations ba ON ba.id = r."allocationId" AND ba."seasonId" = r."seasonId"
        AND ba."participantId" = r."participantId" AND ba."contributionIdentityId" = r."contributionIdentityId"
      JOIN bounties b ON b.id = ba."bountyId" AND b."seasonId" = r."seasonId"
      LEFT JOIN LATERAL (
        SELECT SUM(a."deltaUnits") AS delta FROM reward_adjustments a
        WHERE a."rewardId" = r.id AND a.status = 'APPLIED' AND a.kind = 'ENTITLEMENT'
      ) adjustments ON true
      WHERE r."seasonId" IN (${seasons}) AND r.status = 'FINALIZED'
        AND r."sourceKind" = 'CONTRIBUTION' AND r."contributionIdentityId" IS NOT NULL
    )`;
}
