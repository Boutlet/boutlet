-- CreateEnum
CREATE TYPE "AiChatMode" AS ENUM ('chat', 'agent');

-- CreateEnum
CREATE TYPE "AiChatStatus" AS ENUM ('idle', 'asked', 'thinking', 'usingTools', 'answering', 'error');

-- CreateEnum
CREATE TYPE "AiRole" AS ENUM ('user', 'assistant', 'system');

-- CreateEnum
CREATE TYPE "AiMessageStatus" AS ENUM ('waiting', 'streaming', 'completed', 'paused', 'error');

-- CreateTable
CREATE TABLE "ai_chats" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT,
    "title" VARCHAR(200),
    "mode" "AiChatMode" NOT NULL DEFAULT 'agent',
    "customGuides" VARCHAR(500),
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(10,6),
    "answerCount" INTEGER NOT NULL DEFAULT 0,
    "avgResponseTime" INTEGER,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAskedAt" TIMESTAMPTZ,
    "lastAnsweredAt" TIMESTAMPTZ,
    "lastPausedAt" TIMESTAMPTZ,
    "closedAt" TIMESTAMPTZ,
    "errorAt" TIMESTAMPTZ,
    "status" "AiChatStatus" NOT NULL DEFAULT 'idle',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "metadata" JSONB,

    CONSTRAINT "ai_chats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" TEXT NOT NULL,
    "aiChatId" TEXT,
    "mode" "AiChatMode" NOT NULL DEFAULT 'chat',
    "role" "AiRole" NOT NULL DEFAULT 'user',
    "content" TEXT NOT NULL,
    "turn" INTEGER,
    "usedTools" JSONB,
    "usedData" JSONB,
    "page" TEXT,
    "search" TEXT,
    "inputTokens" INTEGER DEFAULT 0,
    "outputTokens" INTEGER DEFAULT 0,
    "totalTokens" INTEGER DEFAULT 0,
    "cost" DECIMAL(8,6),
    "responseTime" INTEGER,
    "models" JSONB,
    "isError" BOOLEAN NOT NULL DEFAULT false,
    "errorMessage" TEXT,
    "feedback" TEXT,
    "streamStartedAt" TIMESTAMPTZ,
    "streamEndedAt" TIMESTAMPTZ,
    "completedAt" TIMESTAMPTZ,
    "pausedAt" TIMESTAMPTZ,
    "errorAt" TIMESTAMPTZ,
    "feedbackAt" TIMESTAMPTZ,
    "status" "AiMessageStatus" NOT NULL DEFAULT 'waiting',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "metadata" JSONB,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usages" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "totalChats" INTEGER NOT NULL DEFAULT 0,
    "totalMessages" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(10,6) NOT NULL DEFAULT 0,
    "dailyTokens" INTEGER NOT NULL DEFAULT 0,
    "dailyMessages" INTEGER NOT NULL DEFAULT 0,
    "dailyCost" DECIMAL(8,6) NOT NULL DEFAULT 0,
    "lastResetDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modelUsage" JSONB,
    "isBlocked" BOOLEAN NOT NULL DEFAULT false,
    "blockReason" VARCHAR(100),
    "dailyLimit" INTEGER DEFAULT 10000,
    "firstUsedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ai_usages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitors" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "ipAddress" INET NOT NULL,
    "userAgent" TEXT NOT NULL,
    "country" VARCHAR(2) DEFAULT 'KR',
    "region" VARCHAR(100),
    "city" VARCHAR(100),
    "timezone" VARCHAR(50),
    "deviceType" VARCHAR(50) NOT NULL DEFAULT 'unknown',
    "browserName" VARCHAR(50),
    "browserVersion" VARCHAR(20),
    "osName" VARCHAR(50),
    "osVersion" VARCHAR(20),
    "referrer" TEXT,
    "landingPage" VARCHAR(500) NOT NULL,
    "landingSearch" VARCHAR(500),
    "currentPage" VARCHAR(500) NOT NULL,
    "currentSearch" VARCHAR(500),
    "visitCount" INTEGER NOT NULL DEFAULT 1,
    "pageViews" INTEGER NOT NULL DEFAULT 1,
    "firstVisitAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastVisitAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActivityAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptLanguage" VARCHAR(500),
    "screenResolution" VARCHAR(20),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "activeAiChatId" TEXT,
    "metadata" JSONB,

    CONSTRAINT "visitors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_chats_closedAt_idx" ON "ai_chats"("closedAt");

-- CreateIndex
CREATE INDEX "ai_chats_visitorId_closedAt_idx" ON "ai_chats"("visitorId", "closedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usages_visitorId_key" ON "ai_usages"("visitorId");

-- CreateIndex
CREATE INDEX "ai_usages_lastResetDate_idx" ON "ai_usages"("lastResetDate");

-- CreateIndex
CREATE INDEX "ai_usages_isBlocked_idx" ON "ai_usages"("isBlocked");

-- AddForeignKey
ALTER TABLE "ai_chats" ADD CONSTRAINT "ai_chats_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_aiChatId_fkey" FOREIGN KEY ("aiChatId") REFERENCES "ai_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usages" ADD CONSTRAINT "ai_usages_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;
