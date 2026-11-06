-- Isolated Prisma integration fixture copied from Server fixtures/choice-participation-before.sql
-- Minimal prior table fixture for new choice migration; unrelated relations intentionally omitted.
CREATE TYPE "BountyStatus" AS ENUM ('DRAFT', 'OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED', 'CANCELED');
CREATE TYPE "BountyKind" AS ENUM ('OFFICIAL', 'USER');
CREATE TYPE "BoutStatus" AS ENUM ('DRAFT', 'OPEN', 'ARCHIVED', 'CANCELED');
CREATE TYPE "BoutMode" AS ENUM ('OPEN_ENDED', 'RESOLVABLE');
CREATE TYPE "BoutPublicationOrigin" AS ENUM ('PLATFORM_PREPARED', 'COMMUNITY_PROMOTED', 'USER_CREATED');
CREATE TYPE "MissionStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED', 'CANCELED');
CREATE TYPE "SignalStatus" AS ENUM ('ACTIVE', 'WITHDRAWN', 'HIDDEN');
CREATE TYPE "BountyFundingKind" AS ENUM ('PLATFORM_MINT', 'USER_ESCROW');
CREATE TYPE "MissionOutcomeUse" AS ENUM ('NONE', 'CONTEXT', 'RUBRIC');
CREATE TYPE "MissionChoiceResolutionStatus" AS ENUM ('PROVISIONAL', 'FINAL', 'INVALIDATED');
CREATE TYPE "MissionChoiceOutcome" AS ENUM ('RESOLVED', 'NO_MATCH', 'UNAVAILABLE');
CREATE TYPE "RewardEnvironment" AS ENUM ('TESTNET', 'MAINNET');
CREATE TYPE "ComposeDraftKind" AS ENUM ('SIGNAL', 'MISSION_PROPOSAL');
CREATE TYPE "PostType" AS ENUM ('NOTE', 'ARTICLE', 'THREAD', 'REPOST', 'EXTERNAL', 'PORTFOLIO');
CREATE TYPE "post_lang" AS ENUM ('en', 'es', 'fr', 'de', 'ru', 'ko', 'ja', 'zh', 'OTHER', 'UNKNOWN');

CREATE TABLE "bouts" (
    "id" VARCHAR(32) NOT NULL,
    "slug" VARCHAR(100),
    "rootPostId" VARCHAR(32),
    "channelId" VARCHAR(32),
    "creatorActorId" VARCHAR(32) NOT NULL,
    "publicationOrigin" "BoutPublicationOrigin" NOT NULL DEFAULT 'PLATFORM_PREPARED',
    "title" VARCHAR(300) NOT NULL,
    "summary" TEXT,
    "lang" "post_lang" NOT NULL DEFAULT 'UNKNOWN',
    "langDetails" JSONB,
    "i18n" JSONB,
    "lastEditedAt" TIMESTAMPTZ,
    "lastLocalizedAt" TIMESTAMPTZ,
    "mode" "BoutMode" NOT NULL DEFAULT 'OPEN_ENDED',
    "status" "BoutStatus" NOT NULL DEFAULT 'DRAFT',
    "resolutionCriteria" TEXT,
    "resolvedSummary" TEXT,
    "resolvedAt" TIMESTAMPTZ,
    "redactedAt" TIMESTAMPTZ,
    "redactionReason" TEXT,
    "publishedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "bouts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "missions" (
    "id" VARCHAR(32) NOT NULL,
    "boutId" VARCHAR(32) NOT NULL,
    "postId" VARCHAR(32),
    "creatorActorId" VARCHAR(32) NOT NULL,
    "publicationOrigin" "BoutPublicationOrigin" NOT NULL DEFAULT 'PLATFORM_PREPARED',
    "title" VARCHAR(300) NOT NULL,
    "description" TEXT NOT NULL,
    "deliverableSpec" JSONB NOT NULL,
    "activeChoiceVersionId" VARCHAR(32),
    "lang" "post_lang" NOT NULL DEFAULT 'UNKNOWN',
    "langDetails" JSONB,
    "i18n" JSONB,
    "lastEditedAt" TIMESTAMPTZ,
    "lastLocalizedAt" TIMESTAMPTZ,
    "status" "MissionStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMPTZ,
    "closedAt" TIMESTAMPTZ,
    "redactedAt" TIMESTAMPTZ,
    "redactionReason" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "missions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "signals" (
    "id" VARCHAR(32) NOT NULL,
    "postId" VARCHAR(32),
    "boutId" VARCHAR(32) NOT NULL,
    "missionId" VARCHAR(32),
    "authorActorId" VARCHAR(32) NOT NULL,
    "status" "SignalStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "signals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "signal_revisions" (
    "id" VARCHAR(32) NOT NULL,
    "signalId" VARCHAR(32) NOT NULL,
    "version" INTEGER NOT NULL,
    "creatorActorId" VARCHAR(32) NOT NULL,
    "sourcePostUpdatedAt" TIMESTAMPTZ NOT NULL,
    "postType" "PostType" NOT NULL,
    "lang" "post_lang" NOT NULL DEFAULT 'UNKNOWN',
    "langDetails" JSONB,
    "i18n" JSONB,
    "i18nByBlockId" JSONB,
    "lastLocalizedAt" TIMESTAMPTZ,
    "title" TEXT,
    "contentText" TEXT,
    "markdown" TEXT,
    "structure" JSONB,
    "contentHash" VARCHAR(64) NOT NULL,
    "bundleHash" VARCHAR(64) NOT NULL,
    "snapshotSchemaVersion" INTEGER NOT NULL DEFAULT 1,
    "missionIdSnapshot" VARCHAR(32),
    "choiceVersionId" VARCHAR(32),
    "choiceSpecHashSnapshot" VARCHAR(64),
    "selectedChoiceOptionId" VARCHAR(32),
    "selectedChoiceKeySnapshot" VARCHAR(80),
    "selectionRequiredSnapshot" BOOLEAN NOT NULL DEFAULT false,
    "predictionEventId" VARCHAR(32),
    "eventSpecHashSnapshot" VARCHAR(64),
    "responsibleActorIdSnapshot" VARCHAR(32),
    "ownershipIdSnapshot" VARCHAR(32),
    "normalizedText" TEXT,
    "normalizedHash" VARCHAR(64),
    "normalizationVersion" VARCHAR(80),
    "contributionDelta" TEXT,
    "redactedAt" TIMESTAMPTZ,
    "redactionReason" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signal_revisions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bounties" (
    "id" VARCHAR(32) NOT NULL,
    "seasonBoutId" VARCHAR(32) NOT NULL,
    "seasonId" VARCHAR(32) NOT NULL,
    "boutId" VARCHAR(32) NOT NULL,
    "missionId" VARCHAR(32),
    "creatorActorId" VARCHAR(32) NOT NULL,
    "title" VARCHAR(300) NOT NULL,
    "description" TEXT NOT NULL,
    "lang" "post_lang" NOT NULL DEFAULT 'UNKNOWN',
    "langDetails" JSONB,
    "i18n" JSONB,
    "lastEditedAt" TIMESTAMPTZ,
    "lastLocalizedAt" TIMESTAMPTZ,
    "status" "BountyStatus" NOT NULL DEFAULT 'DRAFT',
    "kind" "BountyKind" NOT NULL DEFAULT 'OFFICIAL',
    "fundingKind" "BountyFundingKind" NOT NULL DEFAULT 'PLATFORM_MINT',
    "awardEnvironment" "RewardEnvironment" NOT NULL DEFAULT 'MAINNET',
    "opensAt" TIMESTAMPTZ NOT NULL,
    "submissionsCloseAt" TIMESTAMPTZ NOT NULL,
    "reviewsCloseAt" TIMESTAMPTZ NOT NULL,
    "budgetUnits" DECIMAL(78,0) NOT NULL,
    "maxAwardUnits" DECIMAL(78,0) NOT NULL,
    "curationEnabled" BOOLEAN NOT NULL DEFAULT false,
    "curatorShareBps" INTEGER NOT NULL DEFAULT 0,
    "authorBudgetUnits" DECIMAL(78,0) NOT NULL,
    "curatorBudgetUnits" DECIMAL(78,0) NOT NULL,
    "activePolicyVersionId" VARCHAR(32),
    "finalizedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "bounties_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bounty_policy_versions" (
    "id" VARCHAR(32) NOT NULL,
    "bountyId" VARCHAR(32) NOT NULL,
    "seasonId" VARCHAR(32) NOT NULL,
    "seasonPolicyVersionId" VARCHAR(32) NOT NULL,
    "version" INTEGER NOT NULL,
    "policyHash" VARCHAR(64) NOT NULL,
    "rubricVersion" VARCHAR(80) NOT NULL,
    "rubric" JSONB NOT NULL,
    "eligibilityRules" JSONB NOT NULL,
    "deliverableSnapshot" JSONB,
    "evaluationContextSnapshot" JSONB,
    "missionIdSnapshot" VARCHAR(32),
    "choiceVersionId" VARCHAR(32),
    "choiceSpecHashSnapshot" VARCHAR(64),
    "outcomeUse" "MissionOutcomeUse" NOT NULL DEFAULT 'NONE',
    "requireEventCommitment" BOOLEAN NOT NULL DEFAULT false,
    "selectionRequiredSnapshot" BOOLEAN NOT NULL DEFAULT false,
    "predictionEventId" VARCHAR(32),
    "eventSpecHashSnapshot" VARCHAR(64),
    "lang" "post_lang" NOT NULL DEFAULT 'UNKNOWN',
    "langDetails" JSONB,
    "i18n" JSONB,
    "lastLocalizedAt" TIMESTAMPTZ,
    "budgetUnitsSnapshot" DECIMAL(78,0) NOT NULL,
    "maxAwardUnitsSnapshot" DECIMAL(78,0) NOT NULL,
    "fundingKindSnapshot" "BountyFundingKind" NOT NULL,
    "awardEnvironmentSnapshot" "RewardEnvironment" NOT NULL,
    "curationEnabledSnapshot" BOOLEAN NOT NULL DEFAULT false,
    "curatorShareBpsSnapshot" INTEGER NOT NULL DEFAULT 0,
    "authorBudgetUnitsSnapshot" DECIMAL(78,0) NOT NULL,
    "curatorBudgetUnitsSnapshot" DECIMAL(78,0) NOT NULL,
    "curationEligibilityRules" JSONB,
    "minimumScoreBps" INTEGER NOT NULL DEFAULT 6000,
    "requireEvidence" BOOLEAN NOT NULL DEFAULT false,
    "minimumEvidenceCount" INTEGER NOT NULL DEFAULT 0,
    "formulaVersion" VARCHAR(80) NOT NULL DEFAULT 'score-pro-rata-v1',
    "appealWindowSeconds" INTEGER NOT NULL DEFAULT 259200,
    "publishedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bounty_policy_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mission_choice_versions" (
    "id" VARCHAR(32) NOT NULL,
    "missionId" VARCHAR(32) NOT NULL,
    "boutId" VARCHAR(32) NOT NULL,
    "version" INTEGER NOT NULL,
    "configHash" VARCHAR(64) NOT NULL,
    "prompt" TEXT,
    "observationSpec" JSONB,
    "selectionRequired" BOOLEAN NOT NULL DEFAULT false,
    "predictionEventId" VARCHAR(32),
    "eventSpecHashSnapshot" VARCHAR(64),
    "lang" "post_lang" NOT NULL DEFAULT 'UNKNOWN',
    "langDetails" JSONB,
    "i18n" JSONB,
    "lastLocalizedAt" TIMESTAMPTZ,
    "publishedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mission_choice_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mission_choice_options" (
    "id" VARCHAR(32) NOT NULL,
    "choiceVersionId" VARCHAR(32) NOT NULL,
    "missionId" VARCHAR(32) NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "label" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "predictionEventId" VARCHAR(32),
    "lang" "post_lang" NOT NULL DEFAULT 'UNKNOWN',
    "langDetails" JSONB,
    "i18n" JSONB,
    "lastLocalizedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mission_choice_options_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mission_choice_resolutions" (
    "id" VARCHAR(32) NOT NULL,
    "choiceVersionId" VARCHAR(32) NOT NULL,
    "missionId" VARCHAR(32) NOT NULL,
    "configHashSnapshot" VARCHAR(64) NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "MissionChoiceResolutionStatus" NOT NULL DEFAULT 'PROVISIONAL',
    "outcome" "MissionChoiceOutcome" NOT NULL DEFAULT 'UNAVAILABLE',
    "resolvedChoiceOptionId" VARCHAR(32),
    "resolvedChoiceKeySnapshot" VARCHAR(80),
    "observationSnapshot" JSONB NOT NULL,
    "predictionEventId" VARCHAR(32),
    "eventSpecHashSnapshot" VARCHAR(64),
    "resultHash" VARCHAR(64) NOT NULL,
    "observedAt" TIMESTAMPTZ,
    "capturedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedByActorId" VARCHAR(32) NOT NULL,
    "rationale" TEXT,
    "lang" "post_lang" NOT NULL DEFAULT 'UNKNOWN',
    "langDetails" JSONB,
    "i18n" JSONB,
    "lastLocalizedAt" TIMESTAMPTZ,
    "finalizedAt" TIMESTAMPTZ,
    "invalidatedAt" TIMESTAMPTZ,
    "supersedesResolutionId" VARCHAR(32),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mission_choice_resolutions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "compose_draft_slots" (
    "id" VARCHAR(32) NOT NULL,
    "userId" VARCHAR(32) NOT NULL,
    "kind" "ComposeDraftKind" NOT NULL,
    "contextKey" VARCHAR(100) NOT NULL,
    "boutId" VARCHAR(32) NOT NULL,
    "missionId" VARCHAR(32),
    "activePostId" VARCHAR(32),
    "rewardContext" JSONB,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "compose_draft_slots_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "bounty_policy_versions" ADD CONSTRAINT "bounty_policy_versions_choiceVersionId_missionIdSnapshot_c_fkey" FOREIGN KEY ("choiceVersionId") REFERENCES mission_choice_versions(id);
ALTER TABLE "bounty_policy_versions" ADD CONSTRAINT "policy_selection_requirement_fkey" FOREIGN KEY ("choiceVersionId") REFERENCES mission_choice_versions(id);
ALTER TABLE "signal_revisions" ADD CONSTRAINT "signal_revisions_choiceVersionId_missionIdSnapshot_choiceS_fkey" FOREIGN KEY ("choiceVersionId") REFERENCES mission_choice_versions(id);
ALTER TABLE "signal_revisions" ADD CONSTRAINT "revision_selection_requirement_fkey" FOREIGN KEY ("choiceVersionId") REFERENCES mission_choice_versions(id);
ALTER TABLE "signal_revisions" ADD CONSTRAINT "signal_revisions_selectedChoiceOptionId_choiceVersionId_mi_fkey" FOREIGN KEY ("choiceVersionId") REFERENCES mission_choice_versions(id);
ALTER TABLE "mission_choice_options" ADD CONSTRAINT "mission_choice_options_choiceVersionId_missionId_fkey" FOREIGN KEY ("choiceVersionId") REFERENCES mission_choice_versions(id);
ALTER TABLE "mission_choice_resolutions" ADD CONSTRAINT "mission_choice_resolutions_choiceVersionId_missionId_confi_fkey" FOREIGN KEY ("choiceVersionId") REFERENCES mission_choice_versions(id);
ALTER TABLE "mission_choice_resolutions" ADD CONSTRAINT "mission_choice_resolutions_resolvedChoiceOptionId_choiceVe_fkey" FOREIGN KEY ("choiceVersionId") REFERENCES mission_choice_versions(id);
