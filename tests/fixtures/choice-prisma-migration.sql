-- Isolated Prisma integration fixture copied from Server migrations/20261106120000_choice_participation/migration.sql
-- Versioned choice participation. No destructive backfill, no automatic rewards.
BEGIN;
-- CreateEnum
CREATE TYPE "ParticipationChoiceScope" AS ENUM ('BOUT', 'MISSION');

-- CreateEnum
CREATE TYPE "ParticipationChoiceResolutionMode" AS ENUM ('NONE', 'MANUAL');

-- AlterEnum
ALTER TYPE "MissionChoiceOutcome" ADD VALUE 'NO_CONCLUSION';

-- DropForeignKey
ALTER TABLE "bounty_policy_versions" DROP CONSTRAINT "bounty_policy_versions_choiceVersionId_missionIdSnapshot_c_fkey";

-- DropForeignKey
ALTER TABLE "bounty_policy_versions" DROP CONSTRAINT "policy_selection_requirement_fkey";

-- DropForeignKey
ALTER TABLE "signal_revisions" DROP CONSTRAINT "signal_revisions_choiceVersionId_missionIdSnapshot_choiceS_fkey";

-- DropForeignKey
ALTER TABLE "signal_revisions" DROP CONSTRAINT "revision_selection_requirement_fkey";

-- DropForeignKey
ALTER TABLE "signal_revisions" DROP CONSTRAINT "signal_revisions_selectedChoiceOptionId_choiceVersionId_mi_fkey";

-- DropForeignKey
ALTER TABLE "mission_choice_options" DROP CONSTRAINT "mission_choice_options_choiceVersionId_missionId_fkey";

-- DropForeignKey
ALTER TABLE "mission_choice_resolutions" DROP CONSTRAINT "mission_choice_resolutions_choiceVersionId_missionId_confi_fkey";

-- DropForeignKey
ALTER TABLE "mission_choice_resolutions" DROP CONSTRAINT "mission_choice_resolutions_resolvedChoiceOptionId_choiceVe_fkey";

-- AlterTable
ALTER TABLE "bounty_policy_versions" ADD COLUMN     "choiceOwnerKeySnapshot" VARCHAR(48),
ADD COLUMN     "choiceRewardPolicy" JSONB;

-- AlterTable
ALTER TABLE "bouts" ADD COLUMN     "activeChoiceVersionId" VARCHAR(32);

-- AlterTable
ALTER TABLE "signal_revisions" ADD COLUMN     "choiceOwnerKeySnapshot" VARCHAR(48);

-- AlterTable
ALTER TABLE "mission_choice_versions" ADD COLUMN     "hashSchemaVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "ownerKey" VARCHAR(48),
ADD COLUMN     "resolutionCriteria" TEXT,
ADD COLUMN     "resolutionDeadlineAt" TIMESTAMPTZ,
ADD COLUMN     "resolutionMode" "ParticipationChoiceResolutionMode" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "scope" "ParticipationChoiceScope" NOT NULL DEFAULT 'MISSION',
ADD COLUMN     "targetId" VARCHAR(32),
ALTER COLUMN "missionId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "mission_choice_options" ADD COLUMN     "ownerKey" VARCHAR(48),
ALTER COLUMN "missionId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "mission_choice_resolutions" ADD COLUMN     "ownerKey" VARCHAR(48),
ADD COLUMN     "publishedAt" TIMESTAMPTZ,
ALTER COLUMN "missionId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "compose_draft_slots" ADD COLUMN     "choiceContext" JSONB;

-- Backfill ownership only. Existing configHash/bundleHash/policyHash remain byte-identical.
UPDATE mission_choice_versions SET "ownerKey"='MISSION:' || "missionId", "targetId"="missionId";
UPDATE mission_choice_options o SET "ownerKey"=v."ownerKey" FROM mission_choice_versions v WHERE v.id=o."choiceVersionId";
UPDATE mission_choice_resolutions r SET "ownerKey"=v."ownerKey"
  FROM mission_choice_versions v WHERE v.id=r."choiceVersionId";
UPDATE signal_revisions r SET "choiceOwnerKeySnapshot"=v."ownerKey" FROM mission_choice_versions v WHERE v.id=r."choiceVersionId";
UPDATE bounty_policy_versions p SET "choiceOwnerKeySnapshot"=v."ownerKey" FROM mission_choice_versions v WHERE v.id=p."choiceVersionId";
ALTER TABLE mission_choice_versions ALTER COLUMN "ownerKey" SET NOT NULL, ALTER COLUMN "targetId" SET NOT NULL;
ALTER TABLE mission_choice_options ALTER COLUMN "ownerKey" SET NOT NULL;
ALTER TABLE mission_choice_resolutions ALTER COLUMN "ownerKey" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "mission_choice_versions_ownerKey_version_key" ON "mission_choice_versions"("ownerKey", "version");

-- CreateIndex
CREATE UNIQUE INDEX "mission_choice_versions_id_boutId_key" ON "mission_choice_versions"("id", "boutId");

-- CreateIndex
CREATE UNIQUE INDEX "mission_choice_versions_id_ownerKey_key" ON "mission_choice_versions"("id", "ownerKey");

-- CreateIndex
CREATE UNIQUE INDEX "mission_choice_versions_id_ownerKey_configHash_key" ON "mission_choice_versions"("id", "ownerKey", "configHash");

-- CreateIndex
CREATE UNIQUE INDEX "choice_owner_selection_requirement_key" ON "mission_choice_versions"("id", "ownerKey", "configHash", "selectionRequired");

-- CreateIndex
CREATE UNIQUE INDEX "mission_choice_options_id_choiceVersionId_ownerKey_key_key" ON "mission_choice_options"("id", "choiceVersionId", "ownerKey", "key");

-- AddForeignKey
ALTER TABLE "bounty_policy_versions" ADD CONSTRAINT "bounty_policy_versions_choiceVersionId_choiceOwnerKeySnaps_fkey" FOREIGN KEY ("choiceVersionId", "choiceOwnerKeySnapshot", "choiceSpecHashSnapshot") REFERENCES "mission_choice_versions"("id", "ownerKey", "configHash") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "bounty_policy_versions" ADD CONSTRAINT "policy_selection_requirement_fkey" FOREIGN KEY ("choiceVersionId", "choiceOwnerKeySnapshot", "choiceSpecHashSnapshot", "selectionRequiredSnapshot") REFERENCES "mission_choice_versions"("id", "ownerKey", "configHash", "selectionRequired") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "bouts" ADD CONSTRAINT "bouts_activeChoiceVersionId_id_fkey" FOREIGN KEY ("activeChoiceVersionId", "id") REFERENCES "mission_choice_versions"("id", "boutId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "signal_revisions" ADD CONSTRAINT "signal_revisions_choiceVersionId_choiceOwnerKeySnapshot_ch_fkey" FOREIGN KEY ("choiceVersionId", "choiceOwnerKeySnapshot", "choiceSpecHashSnapshot") REFERENCES "mission_choice_versions"("id", "ownerKey", "configHash") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "signal_revisions" ADD CONSTRAINT "revision_selection_requirement_fkey" FOREIGN KEY ("choiceVersionId", "choiceOwnerKeySnapshot", "choiceSpecHashSnapshot", "selectionRequiredSnapshot") REFERENCES "mission_choice_versions"("id", "ownerKey", "configHash", "selectionRequired") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "signal_revisions" ADD CONSTRAINT "signal_revisions_selectedChoiceOptionId_choiceVersionId_ch_fkey" FOREIGN KEY ("selectedChoiceOptionId", "choiceVersionId", "choiceOwnerKeySnapshot", "selectedChoiceKeySnapshot") REFERENCES "mission_choice_options"("id", "choiceVersionId", "ownerKey", "key") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mission_choice_versions" ADD CONSTRAINT "mission_choice_versions_boutId_fkey" FOREIGN KEY ("boutId") REFERENCES "bouts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mission_choice_options" ADD CONSTRAINT "mission_choice_options_choiceVersionId_ownerKey_fkey" FOREIGN KEY ("choiceVersionId", "ownerKey") REFERENCES "mission_choice_versions"("id", "ownerKey") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mission_choice_resolutions" ADD CONSTRAINT "mission_choice_resolutions_choiceVersionId_ownerKey_config_fkey" FOREIGN KEY ("choiceVersionId", "ownerKey", "configHashSnapshot") REFERENCES "mission_choice_versions"("id", "ownerKey", "configHash") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mission_choice_resolutions" ADD CONSTRAINT "mission_choice_resolutions_resolvedChoiceOptionId_choiceVe_fkey" FOREIGN KEY ("resolvedChoiceOptionId", "choiceVersionId", "ownerKey", "resolvedChoiceKeySnapshot") REFERENCES "mission_choice_options"("id", "choiceVersionId", "ownerKey", "key") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Non-null owner identity closes the nullable Mission composite-FK bypass for Bout choices.
ALTER TABLE mission_choice_versions ADD CONSTRAINT choice_owner_shape_ck CHECK (
  (scope::text='BOUT' AND "missionId" IS NULL AND "targetId"="boutId" AND "ownerKey"='BOUT:' || "boutId") OR
  (scope::text='MISSION' AND "missionId" IS NOT NULL AND "targetId"="missionId" AND "ownerKey"='MISSION:' || "missionId")
);
ALTER TABLE signal_revisions ADD CONSTRAINT choice_revision_shape_ck CHECK (
  ("choiceVersionId" IS NULL AND "choiceOwnerKeySnapshot" IS NULL AND "choiceSpecHashSnapshot" IS NULL
    AND "selectedChoiceOptionId" IS NULL AND "selectedChoiceKeySnapshot" IS NULL AND NOT "selectionRequiredSnapshot") OR
  ("choiceVersionId" IS NOT NULL AND "choiceOwnerKeySnapshot" IS NOT NULL AND "choiceSpecHashSnapshot" IS NOT NULL
    AND (("selectedChoiceOptionId" IS NULL AND "selectedChoiceKeySnapshot" IS NULL AND NOT "selectionRequiredSnapshot") OR
         ("selectedChoiceOptionId" IS NOT NULL AND "selectedChoiceKeySnapshot" IS NOT NULL)))
);
ALTER TABLE bounty_policy_versions ADD CONSTRAINT choice_policy_shape_ck CHECK (
  ("choiceVersionId" IS NULL AND "choiceOwnerKeySnapshot" IS NULL AND "choiceSpecHashSnapshot" IS NULL
    AND "choiceRewardPolicy" IS NULL AND NOT "selectionRequiredSnapshot") OR
  ("choiceVersionId" IS NOT NULL AND "choiceOwnerKeySnapshot" IS NOT NULL AND "choiceSpecHashSnapshot" IS NOT NULL)
);
ALTER TABLE mission_choice_resolutions ADD CONSTRAINT choice_result_shape_ck CHECK (
  (outcome::text='RESOLVED' AND "resolvedChoiceOptionId" IS NOT NULL AND "resolvedChoiceKeySnapshot" IS NOT NULL) OR
  (outcome::text<>'RESOLVED' AND "resolvedChoiceOptionId" IS NULL AND "resolvedChoiceKeySnapshot" IS NULL)
);

CREATE FUNCTION boutlet_choice_version_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE count_options integer;
BEGIN
  IF TG_OP='DELETE' THEN
    IF OLD."publishedAt" IS NOT NULL THEN RAISE EXCEPTION 'published-choice-immutable'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP='UPDATE' AND OLD."publishedAt" IS NOT NULL AND
     (to_jsonb(NEW)-'i18n'-'langDetails'-'lastLocalizedAt') IS DISTINCT FROM
     (to_jsonb(OLD)-'i18n'-'langDetails'-'lastLocalizedAt') THEN
    RAISE EXCEPTION 'published-choice-immutable';
  END IF;
  IF NEW."publishedAt" IS NOT NULL AND (TG_OP='INSERT' OR OLD."publishedAt" IS NULL) THEN
    SELECT count(*) INTO count_options FROM mission_choice_options WHERE "choiceVersionId"=NEW.id;
    IF count_options<2 OR count_options>5 THEN RAISE EXCEPTION 'choice-options-must-be-two-to-five'; END IF;
    IF NEW."hashSchemaVersion">=2 AND NOT NEW."selectionRequired" THEN
      RAISE EXCEPTION 'new-choice-selection-required';
    END IF;
    IF NEW."resolutionMode"::text='MANUAL' AND
       (NEW."resolutionDeadlineAt" IS NULL OR NULLIF(btrim(NEW."resolutionCriteria"),'') IS NULL) THEN
      RAISE EXCEPTION 'choice-resolution-criteria-required';
    END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER choice_version_guard BEFORE INSERT OR UPDATE OR DELETE ON mission_choice_versions
FOR EACH ROW EXECUTE FUNCTION boutlet_choice_version_guard();

CREATE FUNCTION boutlet_choice_option_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parent mission_choice_versions%ROWTYPE;
BEGIN
  IF TG_OP='UPDATE' AND NEW."choiceVersionId" IS DISTINCT FROM OLD."choiceVersionId" THEN
    RAISE EXCEPTION 'choice-option-cannot-be-reparented';
  END IF;
  SELECT * INTO parent FROM mission_choice_versions
    WHERE id=CASE WHEN TG_OP='DELETE' THEN OLD."choiceVersionId" ELSE NEW."choiceVersionId" END FOR UPDATE;
  IF TG_OP='DELETE' THEN
    IF parent."publishedAt" IS NOT NULL THEN RAISE EXCEPTION 'published-choice-option-immutable'; END IF;
    RETURN OLD;
  END IF;
  IF parent."publishedAt" IS NOT NULL AND
     (TG_OP='INSERT' OR (to_jsonb(NEW)-'i18n'-'langDetails'-'lastLocalizedAt') IS DISTINCT FROM
                        (to_jsonb(OLD)-'i18n'-'langDetails'-'lastLocalizedAt')) THEN
    RAISE EXCEPTION 'published-choice-option-immutable';
  END IF;
  IF NEW."missionId" IS DISTINCT FROM parent."missionId" OR NEW."ownerKey"<>parent."ownerKey" OR
     NULLIF(btrim(NEW.label),'') IS NULL OR NEW.key !~ '^[A-Za-z0-9_-]{1,80}$' THEN
    RAISE EXCEPTION 'choice-option-context-invalid';
  END IF;
  IF TG_OP='INSERT' AND (SELECT count(*) FROM mission_choice_options WHERE "choiceVersionId"=parent.id)>=5 THEN
    RAISE EXCEPTION 'choice-options-maximum-five';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER choice_option_guard BEFORE INSERT OR UPDATE OR DELETE ON mission_choice_options
FOR EACH ROW EXECUTE FUNCTION boutlet_choice_option_guard();

CREATE FUNCTION boutlet_active_choice_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE version mission_choice_versions%ROWTYPE;
BEGIN
  IF NEW."activeChoiceVersionId" IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO version FROM mission_choice_versions WHERE id=NEW."activeChoiceVersionId" FOR SHARE;
  IF version.id IS NULL OR version."publishedAt" IS NULL OR version."targetId"<>NEW.id OR
     version.scope::text<>(CASE WHEN TG_TABLE_NAME='bouts' THEN 'BOUT' ELSE 'MISSION' END) THEN
    RAISE EXCEPTION 'active-choice-owner-invalid';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER bout_active_choice_guard BEFORE INSERT OR UPDATE OF "activeChoiceVersionId" ON bouts
FOR EACH ROW EXECUTE FUNCTION boutlet_active_choice_guard();
CREATE TRIGGER mission_active_choice_guard BEFORE INSERT OR UPDATE OF "activeChoiceVersionId" ON missions
FOR EACH ROW EXECUTE FUNCTION boutlet_active_choice_guard();

CREATE FUNCTION boutlet_choice_revision_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE version mission_choice_versions%ROWTYPE; source signals%ROWTYPE;
BEGIN
  IF TG_OP='DELETE' THEN
    IF OLD."choiceVersionId" IS NOT NULL THEN RAISE EXCEPTION 'submitted-choice-immutable'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP='UPDATE' AND ROW(NEW."choiceVersionId",NEW."choiceSpecHashSnapshot",NEW."choiceOwnerKeySnapshot",
    NEW."selectedChoiceOptionId",NEW."selectedChoiceKeySnapshot",NEW."selectionRequiredSnapshot") IS DISTINCT FROM
    ROW(OLD."choiceVersionId",OLD."choiceSpecHashSnapshot",OLD."choiceOwnerKeySnapshot",
    OLD."selectedChoiceOptionId",OLD."selectedChoiceKeySnapshot",OLD."selectionRequiredSnapshot") THEN
    RAISE EXCEPTION 'submitted-choice-immutable';
  END IF;
  IF NEW."choiceVersionId" IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO version FROM mission_choice_versions WHERE id=NEW."choiceVersionId" FOR SHARE;
  SELECT * INTO source FROM signals WHERE id=NEW."signalId";
  IF version."publishedAt" IS NULL OR version."boutId"<>source."boutId" OR
    (version.scope::text='MISSION' AND version."missionId" IS DISTINCT FROM source."missionId") OR
    (version.scope::text='BOUT' AND source."missionId" IS NOT NULL) OR
    (version."hashSchemaVersion">=2 AND NEW."snapshotSchemaVersion"<>4) THEN
    RAISE EXCEPTION 'choice-revision-context-invalid';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER choice_revision_guard BEFORE INSERT OR UPDATE OR DELETE ON signal_revisions
FOR EACH ROW EXECUTE FUNCTION boutlet_choice_revision_guard();

CREATE FUNCTION boutlet_choice_policy_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE version mission_choice_versions%ROWTYPE; source bounties%ROWTYPE;
BEGIN
  IF TG_OP='DELETE' THEN
    IF OLD."publishedAt" IS NOT NULL THEN RAISE EXCEPTION 'published-choice-policy-immutable'; END IF;
    RETURN OLD;
  END IF;
  -- Publication cannot be cleared first to bypass the frozen payout/source contract.
  -- Existing policy semantics are append-only; only display translation caches may change.
  IF TG_OP='UPDATE' AND OLD."publishedAt" IS NOT NULL AND
     (to_jsonb(NEW)-'i18n'-'langDetails'-'lastLocalizedAt') IS DISTINCT FROM
     (to_jsonb(OLD)-'i18n'-'langDetails'-'lastLocalizedAt') THEN
    RAISE EXCEPTION 'published-choice-policy-immutable';
  END IF;
  IF NEW."choiceVersionId" IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO version FROM mission_choice_versions WHERE id=NEW."choiceVersionId" FOR SHARE;
  SELECT * INTO source FROM bounties WHERE id=NEW."bountyId";
  IF version."publishedAt" IS NULL OR version."boutId"<>source."boutId" OR
     version."missionId" IS DISTINCT FROM source."missionId" THEN
    RAISE EXCEPTION 'choice-policy-owner-invalid';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER choice_policy_guard BEFORE INSERT OR UPDATE OR DELETE ON bounty_policy_versions
FOR EACH ROW EXECUTE FUNCTION boutlet_choice_policy_guard();

CREATE FUNCTION boutlet_choice_resolution_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE version mission_choice_versions%ROWTYPE;
BEGIN
  IF TG_OP='DELETE' THEN
    IF OLD."publishedAt" IS NOT NULL THEN RAISE EXCEPTION 'published-choice-result-immutable'; END IF;
    RETURN OLD;
  END IF;
  SELECT * INTO version FROM mission_choice_versions WHERE id=NEW."choiceVersionId" FOR UPDATE;
  IF NEW."ownerKey"<>version."ownerKey" OR NEW."missionId" IS DISTINCT FROM version."missionId" OR
     version."publishedAt" IS NULL OR
     (NEW.status::text='FINAL' AND NEW."finalizedAt" IS NULL) THEN
    RAISE EXCEPTION 'choice-result-context-invalid';
  END IF;
  IF TG_OP='UPDATE' AND OLD."publishedAt" IS NOT NULL AND
     (to_jsonb(NEW)-'status'-'invalidatedAt'-'i18n'-'langDetails'-'lastLocalizedAt') IS DISTINCT FROM
     (to_jsonb(OLD)-'status'-'invalidatedAt'-'i18n'-'langDetails'-'lastLocalizedAt') THEN
    RAISE EXCEPTION 'published-choice-result-immutable';
  END IF;
  IF TG_OP='UPDATE' AND OLD."publishedAt" IS NOT NULL AND NEW.status IS DISTINCT FROM OLD.status AND
     NOT (NEW.status::text='INVALIDATED' AND NEW."invalidatedAt" IS NOT NULL) THEN
    RAISE EXCEPTION 'append-choice-result-version-required';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER choice_resolution_guard BEFORE INSERT OR UPDATE OR DELETE ON mission_choice_resolutions
FOR EACH ROW EXECUTE FUNCTION boutlet_choice_resolution_guard();

COMMIT;
