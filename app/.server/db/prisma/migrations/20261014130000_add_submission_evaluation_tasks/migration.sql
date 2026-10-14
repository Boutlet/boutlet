CREATE TYPE "EvaluationTaskStatus" AS ENUM ('QUEUED', 'RUNNING', 'RETRY_WAIT', 'SUCCEEDED', 'FAILED', 'CANCELED');

ALTER TABLE "bounty_policy_versions" ADD COLUMN "evaluationContextSnapshot" JSONB;
ALTER TABLE "evaluation_runs"
  ADD COLUMN "taskId" VARCHAR(32),
  ADD COLUMN "attempt" INTEGER,
  ADD COLUMN "usageMetadata" JSONB,
  ADD COLUMN "responseMetadata" JSONB;

CREATE TABLE "evaluation_tasks" (
  "id" VARCHAR(32) NOT NULL,
  "submissionVersionId" VARCHAR(32) NOT NULL,
  "status" "EvaluationTaskStatus" NOT NULL DEFAULT 'QUEUED',
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "nextAttemptAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseToken" VARCHAR(64),
  "leaseExpiresAt" TIMESTAMPTZ,
  "inputSnapshot" JSONB,
  "inputHash" VARCHAR(64),
  "executionSnapshot" JSONB,
  "successRunId" VARCHAR(32),
  "lastErrorCode" VARCHAR(100),
  "startedAt" TIMESTAMPTZ,
  "completedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "evaluation_tasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "evaluation_task_attempts_ck" CHECK ("maxAttempts" BETWEEN 1 AND 10 AND "attemptCount" BETWEEN 0 AND "maxAttempts"),
  CONSTRAINT "evaluation_task_lease_ck" CHECK (
    ("status" = 'RUNNING' AND "leaseToken" IS NOT NULL AND "leaseExpiresAt" IS NOT NULL)
    OR ("status" <> 'RUNNING' AND "leaseToken" IS NULL AND "leaseExpiresAt" IS NULL)
  ),
  CONSTRAINT "evaluation_task_success_ck" CHECK (
    ("status" = 'SUCCEEDED' AND "successRunId" IS NOT NULL AND "completedAt" IS NOT NULL)
    OR ("status" <> 'SUCCEEDED' AND "successRunId" IS NULL)
  ),
  CONSTRAINT "evaluation_task_input_ck" CHECK (
    ("inputHash" IS NULL OR "inputHash" ~ '^[0-9a-f]{64}$')
    AND ("inputSnapshot" IS NULL OR jsonb_typeof("inputSnapshot") = 'object')
    AND ("executionSnapshot" IS NULL OR jsonb_typeof("executionSnapshot") = 'object')
  )
);

CREATE UNIQUE INDEX "evaluation_tasks_submissionVersionId_key" ON "evaluation_tasks"("submissionVersionId");
CREATE UNIQUE INDEX "evaluation_tasks_id_submissionVersionId_key" ON "evaluation_tasks"("id", "submissionVersionId");
CREATE UNIQUE INDEX "evaluation_tasks_successRunId_key" ON "evaluation_tasks"("successRunId");
CREATE UNIQUE INDEX "evaluation_tasks_successRunId_submissionVersionId_key" ON "evaluation_tasks"("successRunId", "submissionVersionId");
CREATE INDEX "evaluation_tasks_status_nextAttemptAt_idx" ON "evaluation_tasks"("status", "nextAttemptAt");
CREATE INDEX "evaluation_tasks_status_leaseExpiresAt_idx" ON "evaluation_tasks"("status", "leaseExpiresAt");
CREATE UNIQUE INDEX "evaluation_runs_taskId_attempt_key" ON "evaluation_runs"("taskId", "attempt");
-- Existing duplicate successes must be reviewed, never silently removed by migration.
CREATE UNIQUE INDEX "evaluation_runs_one_success_per_version" ON "evaluation_runs"("submissionVersionId") WHERE "status" = 'SUCCEEDED';

ALTER TABLE "evaluation_tasks" ADD CONSTRAINT "evaluation_tasks_submissionVersionId_fkey" FOREIGN KEY ("submissionVersionId") REFERENCES "bounty_submission_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "evaluation_tasks" ADD CONSTRAINT "evaluation_tasks_successRunId_submissionVersionId_fkey" FOREIGN KEY ("successRunId", "submissionVersionId") REFERENCES "evaluation_runs"("id", "submissionVersionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "evaluation_runs" ADD CONSTRAINT "evaluation_runs_taskId_submissionVersionId_fkey" FOREIGN KEY ("taskId", "submissionVersionId") REFERENCES "evaluation_tasks"("id", "submissionVersionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "evaluation_runs" ADD CONSTRAINT "evaluation_run_attempt_ck" CHECK (("taskId" IS NULL AND "attempt" IS NULL) OR ("taskId" IS NOT NULL AND "attempt" BETWEEN 1 AND 10));
ALTER TABLE "evaluation_runs" ADD CONSTRAINT "evaluation_run_worker_result_ck" CHECK (
  "taskId" IS NULL OR "redactedAt" IS NOT NULL OR
  CASE "status"
    WHEN 'SUCCEEDED' THEN
      "completedAt" IS NOT NULL AND "scoreBps" IS NOT NULL AND "scoreBps" BETWEEN 0 AND 10000
      AND "confidenceBps" IS NOT NULL AND "confidenceBps" BETWEEN 0 AND 10000
      AND "suggestedVerdict" IS NOT NULL AND "criteriaScores" IS NOT NULL AND jsonb_typeof("criteriaScores") = 'object'
      AND "structuredOutput" IS NOT NULL AND jsonb_typeof("structuredOutput") = 'object' AND "structuredOutput" <> '{}'::jsonb
      AND "errorCode" IS NULL AND "errorStage" IS NULL AND "rawOutput" IS NULL
    WHEN 'FAILED' THEN
      "completedAt" IS NOT NULL AND "errorCode" IS NOT NULL AND "errorStage" IS NOT NULL
      AND "scoreBps" IS NULL AND "confidenceBps" IS NULL AND "suggestedVerdict" IS NULL
      AND "criteriaScores" IS NULL AND "structuredOutput" IS NULL
    ELSE "completedAt" IS NULL AND "scoreBps" IS NULL AND "structuredOutput" IS NULL
  END
);
