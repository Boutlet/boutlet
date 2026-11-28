import { Prisma } from '@prisma/client';

/** Read-only projection of approved review outcomes using the exact budget
 * pro-rata, rounding and participant-cap rules used by settlement. Both the
 * public leaderboard and private activity results consume this projection;
 * it never creates or makes a reward payable before final settlement. */
export function reviewedRewardProjectionSql(seasonIds: string[], now: Date) {
  const seasons = seasonIds.length ? Prisma.join(seasonIds) : Prisma.sql`NULL`;
  return Prisma.sql`
    WITH RECURSIVE ledger_amounts AS (
      SELECT r.*, COALESCE(adjustments.delta, 0) AS entitlement_delta,
        COALESCE(adjustments.positive_delta, 0) AS positive_entitlement_delta
      FROM rewards r
      LEFT JOIN LATERAL (
        SELECT SUM(a."deltaUnits") AS delta,
          SUM(GREATEST(a."deltaUnits", 0)) AS positive_delta
        FROM reward_adjustments a
        WHERE a."rewardId" = r.id AND a.status = 'APPLIED' AND a.kind = 'ENTITLEMENT'
      ) adjustments ON true
      WHERE r."seasonId" IN (${seasons})
    ), effective_finalized_rewards AS (
      SELECT r."beneficiaryActorId", r."contributionIdentityId", b."boutId",
        r."amountUnits" + r.entitlement_delta AS amount
      FROM ledger_amounts r
      JOIN season_participants p ON p.id = r."participantId"
        AND p."seasonId" = r."seasonId"
        AND p."responsibleActorId" = r."beneficiaryActorId"
      JOIN bounty_allocations ba ON ba.id = r."allocationId"
        AND ba."seasonId" = r."seasonId" AND ba."participantId" = r."participantId"
      JOIN bounties b ON b.id = ba."bountyId" AND b."seasonId" = r."seasonId"
      WHERE r."seasonId" IN (${seasons}) AND r.status = 'FINALIZED'
        AND r."sourceKind" = 'CONTRIBUTION' AND r."contributionIdentityId" IS NOT NULL
    ), participant_allocated AS (
      -- Settlement never reopens a participant's cap after a negative correction.
      SELECT "participantId", SUM("amountUnits" + positive_entitlement_delta) AS used
      FROM ledger_amounts WHERE status <> 'VOID' GROUP BY "participantId"
    ), reviewed_candidates AS (
      SELECT submission.id AS "submissionId", submission."participantId",
        version."beneficiaryActorId", decision."contributionIdentityId", bounty."boutId",
        bounty.id AS "bountyId", bounty."seasonId", version.id AS "submissionVersionId", decision.id AS "decisionId",
        bounty."reviewsCloseAt", submission."submittedAt",
        bounty."authorBudgetUnits", bounty."maxAwardUnits", policy."minimumScoreBps",
        season_policy."participantCapUnits", COALESCE(allocated.used, 0) AS used,
        COALESCE(decision."proposedAwardUnits",
          DIV(bounty."maxAwardUnits" * decision."scoreBps", 10000)) AS quality_base,
        CASE
          WHEN policy."choiceVersionId" IS NULL OR policy."choiceRewardPolicy" IS NULL
            OR policy."choiceRewardPolicy"->>'mode' IN ('NEUTRAL','EQUAL') THEN 10000
          WHEN policy."choiceRewardPolicy"->>'mode' = 'WEIGHTED'
            AND policy."choiceRewardPolicy"->'weightsBps'->>revision."selectedChoiceKeySnapshot" ~ '^(0|[1-9][0-9]{0,4})$'
            THEN (policy."choiceRewardPolicy"->'weightsBps'->>revision."selectedChoiceKeySnapshot")::numeric
          WHEN policy."choiceRewardPolicy"->>'mode' = 'WINNER_ONLY' AND choice_result.status IN ('PROVISIONAL','FINAL') AND choice_result."invalidatedAt" IS NULL THEN
            CASE WHEN choice_result.outcome = 'RESOLVED' THEN CASE WHEN choice_result."resolvedChoiceKeySnapshot" = revision."selectedChoiceKeySnapshot" THEN 10000 ELSE 0 END
              WHEN choice_result.outcome IN ('NO_CONCLUSION','NO_MATCH','UNAVAILABLE') AND policy."choiceRewardPolicy"->>'unresolved' IN ('QUALITY','EQUAL') THEN 10000 ELSE NULL END
          ELSE NULL END AS choice_factor,
        (policy."choiceRewardPolicy"->>'mode' = 'EQUAL' OR
          (policy."choiceRewardPolicy"->>'mode' = 'WINNER_ONLY' AND choice_result.status IN ('PROVISIONAL','FINAL') AND choice_result."invalidatedAt" IS NULL
            AND choice_result.outcome IN ('NO_CONCLUSION','NO_MATCH','UNAVAILABLE') AND policy."choiceRewardPolicy"->>'unresolved' = 'EQUAL')) AS choice_equal
      FROM bounties bounty
      JOIN bounty_policy_versions policy ON policy.id = bounty."activePolicyVersionId"
        AND policy."bountyId" = bounty.id AND policy."seasonId" = bounty."seasonId"
      JOIN season_policy_versions season_policy ON season_policy.id = policy."seasonPolicyVersionId"
        AND season_policy."seasonId" = bounty."seasonId"
      JOIN bounty_submissions submission ON submission."bountyId" = bounty.id
        AND submission."seasonId" = bounty."seasonId" AND submission."boutId" = bounty."boutId"
      JOIN bounty_submission_versions version ON version."submissionId" = submission.id
        AND version.version = submission."latestVersion"
        AND version."policyVersionId" = policy.id
        AND version."policyHashSnapshot" = policy."policyHash"
        AND (version."acceptedPolicyHash" IS NULL OR version."acceptedPolicyHash" = policy."policyHash")
        AND version."missionIdSnapshot" IS NOT DISTINCT FROM bounty."missionId"
      -- Select the newest decision first: a new rejection must not resurrect an
      -- older acceptance. Published administrator decisions, not LLM runs, are
      -- the approval boundary; their immutable policy was checked when approved.
      JOIN LATERAL (
        SELECT latest.* FROM evaluation_decisions latest
        WHERE latest."submissionId" = submission.id
        ORDER BY latest.version DESC LIMIT 1
      ) decision ON decision."submissionVersionId" = version.id
        AND decision."evaluatedSignalRevisionId" = version."signalRevisionId"
      JOIN signal_revisions revision ON revision.id = version."signalRevisionId"
      LEFT JOIN mission_choice_versions choice_version ON choice_version.id = policy."choiceVersionId"
        AND choice_version."ownerKey" = policy."choiceOwnerKeySnapshot" AND choice_version."configHash" = policy."choiceSpecHashSnapshot"
      LEFT JOIN LATERAL (
        SELECT latest.* FROM mission_choice_resolutions latest
        WHERE latest."choiceVersionId" = choice_version.id AND latest."publishedAt" <= ${now}::timestamptz
        ORDER BY latest.version DESC LIMIT 1
      ) choice_result ON true
      JOIN contribution_identities identity ON identity.id = decision."contributionIdentityId"
        AND identity.status = 'CONFIRMED' AND identity."mergedIntoId" IS NULL
        AND identity."redactedAt" IS NULL AND identity."originRevisionId" = revision.id
      JOIN season_participants participant ON participant.id = submission."participantId"
        AND participant."seasonId" = bounty."seasonId"
        AND participant."responsibleActorId" = version."beneficiaryActorId"
      JOIN bout_actors responsible ON responsible.id = participant."responsibleActorId"
      JOIN users responsible_user ON responsible_user.id = responsible."userId"
      JOIN bout_actors author ON author.id = version."authorActorId"
      LEFT JOIN bout_actor_ownerships ownership ON ownership.id = version."ownershipId"
        AND ownership."agentActorId" = author.id
        AND ownership."responsibleActorId" = version."beneficiaryActorId"
      LEFT JOIN participant_allocated allocated ON allocated."participantId" = participant.id
      WHERE bounty."seasonId" IN (${seasons})
        AND bounty.status IN ('OPEN', 'REVIEWING', 'FINALIZING')
        AND bounty."submissionsCloseAt" <= ${now}::timestamptz
        AND bounty."reviewsCloseAt" <= ${now}::timestamptz
        AND NOT EXISTS (SELECT 1 FROM bounty_settlements settled WHERE settled."bountyId" = bounty.id)
        AND NOT EXISTS (SELECT 1 FROM bounty_allocations allocation WHERE allocation."submissionId" = submission.id)
        AND submission.status IN ('PROVISIONAL', 'APPEALED', 'ACCEPTED')
        AND submission."withdrawnAt" IS NULL AND revision."redactedAt" IS NULL
        AND decision.stage IN ('PROVISIONAL', 'FINAL') AND decision.verdict = 'ACCEPTED'
        AND decision."publishedAt" <= ${now}::timestamptz AND decision."redactedAt" IS NULL
        AND decision."scoreBps" BETWEEN policy."minimumScoreBps" AND 10000
        AND (decision."proposedAwardUnits" IS NULL OR decision."proposedAwardUnits" BETWEEN 0 AND bounty."maxAwardUnits")
        AND participant."eligibilityStatus" NOT IN ('EXCLUDED', 'SUSPENDED')
        AND responsible.kind = 'HUMAN' AND responsible."isActive" = true
        AND responsible."deactivatedAt" IS NULL AND responsible_user.kind = 'HUMAN'
        AND responsible_user."isActive" = true AND responsible_user."deletedAt" IS NULL
        AND author."isActive" = true AND author."deactivatedAt" IS NULL
        AND ((author.kind = 'HUMAN' AND author.id = version."beneficiaryActorId")
          OR (author.kind = 'AGENT' AND ownership.status IN ('ACCEPTED', 'ENDED')
            AND ownership."acceptedAt" <= version."submittedAt"
            AND ownership."effectiveFrom" <= version."submittedAt"
            AND (ownership."effectiveUntil" IS NULL OR ownership."effectiveUntil" > version."submittedAt")))
        AND policy."publishedAt" <= ${now}::timestamptz
        AND season_policy."publishedAt" <= ${now}::timestamptz
        AND policy."formulaVersion" IN ('score-pro-rata-v1','choice-pro-rata-v1')
        AND policy."outcomeUse" <> 'RUBRIC' AND policy."requireEventCommitment" = false
        AND (policy."choiceVersionId" IS NULL OR (
          choice_version.id IS NOT NULL AND choice_version."publishedAt" <= ${now}::timestamptz
          AND revision."choiceVersionId" = policy."choiceVersionId"
          AND revision."choiceOwnerKeySnapshot" = policy."choiceOwnerKeySnapshot"
          AND revision."choiceSpecHashSnapshot" = policy."choiceSpecHashSnapshot"
          AND EXISTS (SELECT 1 FROM mission_choice_options option WHERE option.id = revision."selectedChoiceOptionId" AND option."choiceVersionId" = choice_version.id AND option.key = revision."selectedChoiceKeySnapshot")
        ))
        -- Match the supported settlement calculator's budget policy. This read
        -- projection never creates a payable Reward or bypasses final settlement.
        AND bounty.kind = 'OFFICIAL' AND bounty."fundingKind" = 'PLATFORM_MINT'
        AND bounty."awardEnvironment" = 'MAINNET' AND bounty."curationEnabled" = false
        AND bounty."curatorShareBps" = 0 AND bounty."curatorBudgetUnits" = 0
        AND bounty."authorBudgetUnits" = bounty."budgetUnits"
        AND bounty."budgetUnits" >= 0 AND bounty."maxAwardUnits" BETWEEN 0 AND bounty."budgetUnits"
        AND policy."minimumScoreBps" BETWEEN 0 AND 10000
        AND policy."budgetUnitsSnapshot" = bounty."budgetUnits"
        AND policy."authorBudgetUnitsSnapshot" = bounty."authorBudgetUnits"
        AND policy."maxAwardUnitsSnapshot" = bounty."maxAwardUnits"
        AND policy."curatorBudgetUnitsSnapshot" = 0 AND policy."curatorShareBpsSnapshot" = 0
        AND policy."curationEnabledSnapshot" = false
        AND policy."fundingKindSnapshot" = bounty."fundingKind"
        AND policy."awardEnvironmentSnapshot" = bounty."awardEnvironment"
        AND policy."missionIdSnapshot" IS NOT DISTINCT FROM bounty."missionId"
        AND season_policy."supportCurationEnabled" = false
        AND season_policy."userFundedBountiesEnabled" = false
        AND season_policy."officialCuratorShareBps" = 0
    ), candidate_identity_family AS (
      -- Only traverse identities relevant to this season's reviewed candidates.
      -- A held/void reward, including one on a merged alias, still owns the identity.
      SELECT identity.id, identity.id AS root
      FROM contribution_identities identity
      WHERE identity.id IN (SELECT "contributionIdentityId" FROM reviewed_candidates)
      UNION
      SELECT child.id, parent.root FROM contribution_identities child
      JOIN candidate_identity_family parent ON child."mergedIntoId" = parent.id
    ), reviewed_eligible AS (
      SELECT candidate.*
      FROM reviewed_candidates candidate WHERE NOT EXISTS (
          SELECT 1 FROM candidate_identity_family family
          JOIN rewards reward ON reward."contributionIdentityId" = family.id
          WHERE family.root = candidate."contributionIdentityId"
        )
    ), reviewed_choice_bases AS (
      SELECT eligible.*, CASE WHEN choice_equal THEN LEAST("maxAwardUnits", DIV("authorBudgetUnits", COUNT(*) OVER (PARTITION BY "bountyId")))
        ELSE DIV(quality_base * choice_factor, 10000) END AS rank_base
      FROM reviewed_eligible eligible WHERE choice_factor BETWEEN 0 AND 10000
    ), reviewed_choice_ranked AS (
      -- A zero allocation creates no Reward and must not hide a later payable identity.
      SELECT candidate.*, ROW_NUMBER() OVER (PARTITION BY "seasonId", "contributionIdentityId"
        ORDER BY CASE WHEN rank_base > 0 THEN 0 ELSE 1 END,
          "reviewsCloseAt", "submittedAt", "submissionId") AS identity_position
      FROM reviewed_choice_bases candidate
    ), reviewed_deduplicated_bases AS (
      -- Settlement removes already owned identities before the equal-share denominator.
      SELECT candidate.*, CASE WHEN choice_equal THEN LEAST("maxAwardUnits", DIV("authorBudgetUnits", COUNT(*) OVER (PARTITION BY "bountyId")))
        ELSE DIV(quality_base * choice_factor, 10000) END AS base
      FROM reviewed_choice_ranked candidate WHERE identity_position = 1
    ), reviewed_bases AS (
      SELECT candidate.*, SUM(base) OVER (PARTITION BY "bountyId") AS total_base FROM reviewed_deduplicated_bases candidate
    ), reviewed_scaled AS (
      -- Match the settlement rules for score fallback, budget scaling, and rounding.
      -- Leave any remainder from caps and rounding undistributed.
      SELECT *, DIV(base * "authorBudgetUnits",
        GREATEST(1, total_base, "authorBudgetUnits")) AS scaled,
        ROW_NUMBER() OVER (PARTITION BY "participantId"
          ORDER BY "reviewsCloseAt", "submittedAt", "submissionId") AS participant_position
      FROM reviewed_bases
    ), reviewed_capped AS (
      SELECT scaled.*, LEAST(scaled.scaled,
        GREATEST(0, COALESCE(scaled."participantCapUnits" - scaled.used, scaled.scaled))) AS amount,
        LEAST(scaled.scaled,
          GREATEST(0, COALESCE(scaled."participantCapUnits" - scaled.used, scaled.scaled))) AS projected_used
      FROM reviewed_scaled scaled WHERE participant_position = 1
      UNION ALL
      SELECT scaled.*, LEAST(scaled.scaled,
        GREATEST(0, COALESCE(scaled."participantCapUnits" - scaled.used - previous.projected_used, scaled.scaled))) AS amount,
        previous.projected_used + LEAST(scaled.scaled,
          GREATEST(0, COALESCE(scaled."participantCapUnits" - scaled.used - previous.projected_used, scaled.scaled))) AS projected_used
      FROM reviewed_scaled scaled
      JOIN reviewed_capped previous ON previous."participantId" = scaled."participantId"
        AND scaled.participant_position = previous.participant_position + 1
    ), effective_rewards AS (
      SELECT "beneficiaryActorId", "contributionIdentityId", "boutId", amount
      FROM effective_finalized_rewards
      UNION ALL
      SELECT "beneficiaryActorId", "contributionIdentityId", "boutId", amount
      FROM reviewed_capped

    )
  `;
}
