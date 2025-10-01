-- CreateEnum
CREATE TYPE "public"."AgentEventType" AS ENUM ('created', 'statusChanged', 'phaseChanged', 'locked', 'unlocked', 'paused', 'resumed', 'error', 'configUpdated', 'writeSocial', 'commented', 'followed', 'liked', 'reposted', 'avatarChanged', 'avatarUpdated', 'goalAdded', 'goalRemoved', 'goalAchieved', 'goalFailed', 'ownershipTransferred');

-- CreateEnum
CREATE TYPE "public"."AgentTurnStatus" AS ENUM ('running', 'succeeded', 'failed', 'cancelled', 'skipped');

-- CreateEnum
CREATE TYPE "public"."AgentStatus" AS ENUM ('active', 'inactive', 'pending', 'waiting', 'banned', 'paused', 'error');

-- CreateEnum
CREATE TYPE "public"."AgentPhase" AS ENUM ('awakening', 'working', 'resting');

-- CreateEnum
CREATE TYPE "public"."AgentAction" AS ENUM ('idle', 'loading', 'planning', 'thinking', 'watching', 'acting', 'error');

-- CreateEnum
CREATE TYPE "public"."AgentPattern" AS ENUM ('socialCreator');

-- CreateTable
CREATE TABLE "public"."agent_events" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "type" "public"."AgentEventType" NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."agent_turns" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "turnNumber" INTEGER NOT NULL DEFAULT 1,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 10,
    "actions" "public"."AgentAction"[],
    "thoughts" JSONB,
    "usedTools" JSONB,
    "messages" JSONB,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "cost" DECIMAL(10,6) NOT NULL DEFAULT 0,
    "queueName" VARCHAR(100),
    "jobId" VARCHAR(100),
    "jobKey" VARCHAR(150),
    "jobData" JSONB,
    "startedAt" TIMESTAMPTZ,
    "finishedAt" TIMESTAMPTZ,
    "status" "public"."AgentTurnStatus" NOT NULL DEFAULT 'running',
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "errorData" JSONB,
    "lastErrorMessage" TEXT,
    "lastErrorAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "metadata" JSONB,

    CONSTRAINT "agent_turns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."agents" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ownerId" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "langs" VARCHAR(10)[] DEFAULT ARRAY['ko']::VARCHAR(10)[],
    "persona" VARCHAR(100),
    "strategy" VARCHAR(100),
    "settings" JSONB,
    "turnDelayMs" INTEGER NOT NULL DEFAULT 60000,
    "jitterMs" INTEGER NOT NULL DEFAULT 5000,
    "maxTokensPerTurn" INTEGER NOT NULL DEFAULT 1500,
    "maxTurnsPerDay" INTEGER NOT NULL DEFAULT 20,
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.4,
    "thinkingLevel" INTEGER NOT NULL DEFAULT 2,
    "timezone" VARCHAR(50) DEFAULT 'Asia/Seoul',
    "activeStartTime" INTEGER,
    "activeEndTime" INTEGER,
    "patterns" "public"."AgentPattern"[] DEFAULT ARRAY['socialCreator']::"public"."AgentPattern"[],
    "goals" TEXT[],
    "policy" JSONB,
    "tools" JSONB,
    "sources" JSONB,
    "phase" "public"."AgentPhase" NOT NULL DEFAULT 'awakening',
    "currentGoals" TEXT[],
    "achievedGoals" TEXT[],
    "tokensUsed" INTEGER NOT NULL DEFAULT 0,
    "turnCount" INTEGER NOT NULL DEFAULT 0,
    "memory" JSONB,
    "turnNumber" INTEGER NOT NULL DEFAULT 0,
    "plan" JSONB,
    "location" JSONB,
    "nextAwakeAt" TIMESTAMPTZ,
    "nextAwayAt" TIMESTAMPTZ,
    "totalTurns" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(12,6) NOT NULL DEFAULT 0,
    "status" "public"."AgentStatus" NOT NULL DEFAULT 'pending',
    "bannedReason" VARCHAR(100),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "lastActiveAt" TIMESTAMPTZ,
    "lastInactiveAt" TIMESTAMPTZ,
    "lastBannedAt" TIMESTAMPTZ,
    "lastErrorAt" TIMESTAMPTZ,
    "lastPausedAt" TIMESTAMPTZ,
    "lastRestedAt" TIMESTAMPTZ,
    "lastAwokeAt" TIMESTAMPTZ,
    "lastTurnAt" TIMESTAMPTZ,
    "lastAchievedAt" TIMESTAMPTZ,
    "metadata" JSONB,

    CONSTRAINT "agents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "agent_events_agentId_createdAt_idx" ON "public"."agent_events"("agentId", "createdAt");

-- CreateIndex
CREATE INDEX "agent_turns_agentId_status_startedAt_idx" ON "public"."agent_turns"("agentId", "status", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "uniq_agent_turn" ON "public"."agent_turns"("agentId", "turnNumber");

-- CreateIndex
CREATE UNIQUE INDEX "agents_userId_key" ON "public"."agents"("userId");

-- CreateIndex
CREATE INDEX "agents_userId_idx" ON "public"."agents"("userId");

-- CreateIndex
CREATE INDEX "agents_ownerId_idx" ON "public"."agents"("ownerId");

-- AddForeignKey
ALTER TABLE "public"."agent_events" ADD CONSTRAINT "agent_events_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "public"."agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agent_turns" ADD CONSTRAINT "agent_turns_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "public"."agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agents" ADD CONSTRAINT "agents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agents" ADD CONSTRAINT "agents_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
