-- CreateEnum
CREATE TYPE "public"."AddressVisibility" AS ENUM ('public', 'unlisted', 'private');

-- CreateEnum
CREATE TYPE "public"."VerificationStatus" AS ENUM ('none', 'pending', 'verified', 'failed');

-- CreateEnum
CREATE TYPE "public"."VerificationMethod" AS ENUM ('none', 'signMessage', 'onchainTx', 'ownerOf', 'dnsTxt', 'other');

-- CreateEnum
CREATE TYPE "public"."AgentEventType" AS ENUM ('created', 'statusChanged', 'phaseChanged', 'locked', 'unlocked', 'paused', 'resumed', 'error', 'configUpdated', 'writeSocial', 'commented', 'followed', 'liked', 'reposted', 'avatarChanged', 'avatarUpdated', 'goalAdded', 'goalRemoved', 'goalAchieved', 'goalFailed', 'ownershipTransferred');

-- CreateEnum
CREATE TYPE "public"."AgentAction" AS ENUM ('idle', 'loading', 'planning', 'thinking', 'watching', 'acting', 'error');

-- CreateEnum
CREATE TYPE "public"."AgentTurnStatus" AS ENUM ('running', 'succeeded', 'failed', 'cancelled', 'skipped');

-- CreateEnum
CREATE TYPE "public"."AgentStatus" AS ENUM ('active', 'inactive', 'pending', 'waiting', 'banned', 'paused', 'error');

-- CreateEnum
CREATE TYPE "public"."AgentPhase" AS ENUM ('awakening', 'working', 'resting');

-- CreateEnum
CREATE TYPE "public"."AgentPattern" AS ENUM ('socialCreator');

-- CreateEnum
CREATE TYPE "public"."AiChatMode" AS ENUM ('chat', 'agent');

-- CreateEnum
CREATE TYPE "public"."AiChatStatus" AS ENUM ('idle', 'asked', 'thinking', 'usingTools', 'answering', 'error');

-- CreateEnum
CREATE TYPE "public"."AiRole" AS ENUM ('user', 'model', 'system');

-- CreateEnum
CREATE TYPE "public"."AiMessageType" AS ENUM ('text', 'command');

-- CreateEnum
CREATE TYPE "public"."AiMessageStatus" AS ENUM ('waiting', 'streaming', 'completed', 'paused', 'error');

-- CreateEnum
CREATE TYPE "public"."AiPlanType" AS ENUM ('free', 'pro', 'enterprise');

-- CreateEnum
CREATE TYPE "public"."AvatarEventType" AS ENUM ('created', 'updated', 'resized', 'verified', 'deleted', 'setAsCurrent', 'unsetAsCurrent');

-- CreateEnum
CREATE TYPE "public"."NftStandard" AS ENUM ('erc721', 'erc1155', 'ordinals', 'other');

-- CreateEnum
CREATE TYPE "public"."AvatarKind" AS ENUM ('upload', 'nft');

-- CreateEnum
CREATE TYPE "public"."CommentStatus" AS ENUM ('active', 'pending', 'hidden', 'archived', 'deleted');

-- CreateEnum
CREATE TYPE "public"."ReactionKind" AS ENUM ('like', 'love', 'laugh', 'wow', 'sad', 'angry', 'eyes', 'checked', 'rocket', 'moon');

-- CreateEnum
CREATE TYPE "public"."ShareTarget" AS ENUM ('inApp', 'external');

-- CreateEnum
CREATE TYPE "public"."SocialStatus" AS ENUM ('draft', 'published', 'archived');

-- CreateEnum
CREATE TYPE "public"."CredentialKind" AS ENUM ('password', 'totp', 'webAuthn', 'oauth', 'apiToken', 'serviceAccount');

-- CreateEnum
CREATE TYPE "public"."UserKind" AS ENUM ('human', 'agent');

-- CreateTable
CREATE TABLE "public"."accounts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "namespace" VARCHAR(100) NOT NULL,
    "network" VARCHAR(100) NOT NULL,
    "chainId" BIGINT,
    "address" VARCHAR(100) NOT NULL,
    "addressChecksum" VARCHAR(100),
    "kind" VARCHAR(50) NOT NULL,
    "label" VARCHAR(100),
    "visibility" "public"."AddressVisibility" NOT NULL DEFAULT 'public',
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "verificationStatus" "public"."VerificationStatus" NOT NULL DEFAULT 'none',
    "verificationMethod" "public"."VerificationMethod" NOT NULL DEFAULT 'none',
    "verifiedAt" TIMESTAMPTZ,
    "verificationProof" JSONB,
    "metadata" JSONB,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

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
    "models" JSONB,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "cost" DECIMAL(10,6) NOT NULL DEFAULT 0,
    "jobName" VARCHAR(100),
    "jobId" VARCHAR(100),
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
    "lang" VARCHAR(10) NOT NULL DEFAULT 'ko',
    "subLangs" VARCHAR(10)[],
    "persona" VARCHAR(100),
    "strategy" VARCHAR(100),
    "settings" JSONB,
    "turnDelayMs" INTEGER NOT NULL DEFAULT 60000,
    "jitterMs" INTEGER NOT NULL DEFAULT 5000,
    "maxTokensPerTurn" INTEGER NOT NULL DEFAULT 100000,
    "maxTokensPerDay" INTEGER NOT NULL DEFAULT 2000000,
    "maxTurnsPerDay" INTEGER NOT NULL DEFAULT 10,
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.4,
    "thinkingLevel" INTEGER NOT NULL DEFAULT 2,
    "activityLevel" INTEGER NOT NULL DEFAULT 2,
    "activityFrequency" INTEGER NOT NULL DEFAULT 2,
    "timezone" VARCHAR(50) DEFAULT 'Asia/Seoul',
    "activityStartTime" INTEGER,
    "activityEndTime" INTEGER,
    "workflow" JSONB,
    "patterns" "public"."AgentPattern"[] DEFAULT ARRAY['socialCreator']::"public"."AgentPattern"[],
    "volumes" JSONB,
    "checkpoints" JSONB,
    "policy" JSONB,
    "tools" JSONB,
    "sources" JSONB,
    "phase" "public"."AgentPhase" NOT NULL DEFAULT 'resting',
    "goals" TEXT[],
    "achievedGoals" TEXT[],
    "tokensUsed" INTEGER NOT NULL DEFAULT 0,
    "turnCount" INTEGER NOT NULL DEFAULT 0,
    "memory" JSONB,
    "turnNumber" INTEGER NOT NULL DEFAULT 0,
    "plan" JSONB,
    "location" JSONB,
    "nextAwakeAt" TIMESTAMPTZ,
    "nextRestAt" TIMESTAMPTZ,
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

-- CreateTable
CREATE TABLE "public"."ai_chats" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT,
    "userId" TEXT,
    "title" VARCHAR(200),
    "mode" "public"."AiChatMode" NOT NULL DEFAULT 'agent',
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
    "status" "public"."AiChatStatus" NOT NULL DEFAULT 'idle',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "metadata" JSONB,

    CONSTRAINT "ai_chats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ai_messages" (
    "id" TEXT NOT NULL,
    "aiChatId" TEXT,
    "mode" "public"."AiChatMode" NOT NULL DEFAULT 'chat',
    "role" "public"."AiRole" NOT NULL DEFAULT 'user',
    "type" "public"."AiMessageType" NOT NULL DEFAULT 'text',
    "text" TEXT NOT NULL,
    "turn" INTEGER,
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
    "status" "public"."AiMessageStatus" NOT NULL DEFAULT 'waiting',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "metadata" JSONB,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ai_usages" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT,
    "userId" TEXT,
    "totalChats" INTEGER NOT NULL DEFAULT 0,
    "totalMessages" INTEGER NOT NULL DEFAULT 0,
    "totalAnswers" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(10,6) NOT NULL DEFAULT 0,
    "dailyMessages" INTEGER NOT NULL DEFAULT 0,
    "dailyAnswers" INTEGER NOT NULL DEFAULT 0,
    "dailyTokens" INTEGER NOT NULL DEFAULT 0,
    "dailyCost" DECIMAL(8,6) NOT NULL DEFAULT 0,
    "lastResetDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modelUsage" JSONB,
    "isBlocked" BOOLEAN NOT NULL DEFAULT false,
    "blockReason" VARCHAR(100),
    "dailyFreeTokens" INTEGER DEFAULT 10000,
    "dailyMaxTokens" INTEGER DEFAULT 100000,
    "planType" "public"."AiPlanType" NOT NULL DEFAULT 'free',
    "firstUsedAt" TIMESTAMPTZ,
    "lastUsedAt" TIMESTAMPTZ,
    "lastBlockAt" TIMESTAMPTZ,
    "lastUnblockAt" TIMESTAMPTZ,
    "planChangedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ai_usages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."avatar_events" (
    "id" TEXT NOT NULL,
    "avatarId" TEXT NOT NULL,
    "type" "public"."AvatarEventType" NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avatar_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."avatar_nfts" (
    "avatarId" TEXT NOT NULL,
    "network" VARCHAR(100) NOT NULL,
    "chainId" INTEGER,
    "standard" "public"."NftStandard" NOT NULL DEFAULT 'erc721',
    "contract" VARCHAR(100),
    "itemId" VARCHAR(100),
    "itemNumber" DECIMAL(78,0),
    "tokenUri" TEXT,
    "metadata" JSONB,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMPTZ,
    "verifiedOwner" VARCHAR(120),

    CONSTRAINT "avatar_nfts_pkey" PRIMARY KEY ("avatarId")
);

-- CreateTable
CREATE TABLE "public"."avatar_ownership_verifications" (
    "id" TEXT NOT NULL,
    "avatarId" TEXT NOT NULL,
    "attemptedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "result" BOOLEAN NOT NULL,
    "owner" VARCHAR(120),
    "verificationStatus" "public"."VerificationStatus" NOT NULL DEFAULT 'none',
    "verificationMethod" "public"."VerificationMethod" NOT NULL DEFAULT 'none',
    "verifiedAt" TIMESTAMPTZ,
    "verificationProof" JSONB,
    "checker" VARCHAR(100),
    "metadata" JSONB,

    CONSTRAINT "avatar_ownership_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."avatars" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "public"."AvatarKind" NOT NULL DEFAULT 'upload',
    "title" VARCHAR(200),
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "originalKey" VARCHAR(500) NOT NULL,
    "originalUrl" TEXT NOT NULL,
    "contentType" VARCHAR(100) NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "bytes" INTEGER,
    "sha256" VARCHAR(128) NOT NULL,
    "blurhash" VARCHAR(120),
    "dominantColorHex" VARCHAR(9),
    "smallKey" VARCHAR(500),
    "smallUrl" TEXT,
    "mediumKey" VARCHAR(500),
    "mediumUrl" TEXT,
    "largeKey" VARCHAR(500),
    "largeUrl" TEXT,
    "xLargeKey" VARCHAR(500),
    "xLargeUrl" TEXT,

    CONSTRAINT "avatars_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."comment_flags" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" VARCHAR(200),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ,

    CONSTRAINT "comment_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."comment_mentions" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "mentionedUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comment_mentions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."comment_reactions" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "public"."ReactionKind" NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comment_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."comments" (
    "id" TEXT NOT NULL,
    "socialId" TEXT NOT NULL,
    "rootId" TEXT,
    "parentId" TEXT,
    "depth" INTEGER NOT NULL DEFAULT 0,
    "path" VARCHAR(2048) NOT NULL,
    "content" TEXT,
    "lang" VARCHAR(8),
    "authorId" TEXT,
    "status" "public"."CommentStatus" NOT NULL DEFAULT 'active',
    "isEdited" BOOLEAN NOT NULL DEFAULT false,
    "editedAt" TIMESTAMPTZ,
    "deletedAt" TIMESTAMPTZ,
    "metadata" JSONB,
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."social_flags" (
    "id" TEXT NOT NULL,
    "socialId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" VARCHAR(200),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ,

    CONSTRAINT "social_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."social_mentions" (
    "id" TEXT NOT NULL,
    "socialId" TEXT NOT NULL,
    "mentionedUserId" TEXT NOT NULL,
    "source" VARCHAR(20),
    "startOffset" INTEGER,
    "endOffset" INTEGER,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_mentions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."social_reactions" (
    "id" TEXT NOT NULL,
    "socialId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "public"."ReactionKind" NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."social_shares" (
    "id" TEXT NOT NULL,
    "socialId" TEXT NOT NULL,
    "sharerId" TEXT NOT NULL,
    "target" "public"."ShareTarget" NOT NULL DEFAULT 'inApp',
    "channel" VARCHAR(50),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "social_shares_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."socials" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "docId" VARCHAR(100) NOT NULL,
    "hash" VARCHAR(100) NOT NULL,
    "versionHash" VARCHAR(100) NOT NULL,
    "visibility" BOOLEAN NOT NULL DEFAULT true,
    "status" "public"."SocialStatus" NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMPTZ,
    "commentCount" INTEGER NOT NULL DEFAULT 0,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "reactionCount" INTEGER NOT NULL DEFAULT 0,
    "mentionCount" INTEGER NOT NULL DEFAULT 0,
    "shareCount" INTEGER NOT NULL DEFAULT 0,
    "quoteCount" INTEGER NOT NULL DEFAULT 0,
    "quotedSocialId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "metadata" JSONB,

    CONSTRAINT "socials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_credentials" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "public"."CredentialKind" NOT NULL,
    "label" VARCHAR(100),
    "provider" VARCHAR(50),
    "identifier" VARCHAR(320),
    "secretHash" TEXT,
    "publicData" JSONB,
    "lastUsedAt" TIMESTAMPTZ,
    "scopes" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "expiresAt" TIMESTAMPTZ,
    "revokedAt" TIMESTAMPTZ,
    "rotatedAt" TIMESTAMPTZ,
    "metadata" JSONB,

    CONSTRAINT "user_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."users" (
    "id" TEXT NOT NULL,
    "kind" "public"."UserKind" NOT NULL DEFAULT 'human',
    "email" VARCHAR(320) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "bio" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "currentAvatarId" TEXT,
    "metadata" JSONB,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."visitors" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "fingerprint" VARCHAR(100) NOT NULL,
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
    "landingPage" TEXT NOT NULL,
    "landingSearch" TEXT,
    "currentPage" TEXT NOT NULL,
    "currentSearch" TEXT,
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
    "metadata" JSONB,

    CONSTRAINT "visitors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "accounts_userId_idx" ON "public"."accounts"("userId");

-- CreateIndex
CREATE INDEX "accounts_namespace_network_idx" ON "public"."accounts"("namespace", "network");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_namespace_network_chainId_address_key" ON "public"."accounts"("namespace", "network", "chainId", "address");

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

-- CreateIndex
CREATE INDEX "ai_chats_closedAt_idx" ON "public"."ai_chats"("closedAt");

-- CreateIndex
CREATE INDEX "ai_chats_visitorId_closedAt_idx" ON "public"."ai_chats"("visitorId", "closedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usages_visitorId_key" ON "public"."ai_usages"("visitorId");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usages_userId_key" ON "public"."ai_usages"("userId");

-- CreateIndex
CREATE INDEX "ai_usages_lastResetDate_idx" ON "public"."ai_usages"("lastResetDate");

-- CreateIndex
CREATE INDEX "ai_usages_isBlocked_idx" ON "public"."ai_usages"("isBlocked");

-- CreateIndex
CREATE INDEX "avatar_events_avatarId_createdAt_idx" ON "public"."avatar_events"("avatarId", "createdAt");

-- CreateIndex
CREATE INDEX "avatar_ownership_verifications_avatarId_attemptedAt_idx" ON "public"."avatar_ownership_verifications"("avatarId", "attemptedAt");

-- CreateIndex
CREATE INDEX "avatars_userId_createdAt_idx" ON "public"."avatars"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "comment_flags_commentId_idx" ON "public"."comment_flags"("commentId");

-- CreateIndex
CREATE INDEX "comment_flags_reporterId_idx" ON "public"."comment_flags"("reporterId");

-- CreateIndex
CREATE INDEX "comment_mentions_mentionedUserId_idx" ON "public"."comment_mentions"("mentionedUserId");

-- CreateIndex
CREATE INDEX "comment_reactions_userId_idx" ON "public"."comment_reactions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "comment_reactions_commentId_userId_kind_key" ON "public"."comment_reactions"("commentId", "userId", "kind");

-- CreateIndex
CREATE INDEX "comments_socialId_rootId_path_idx" ON "public"."comments"("socialId", "rootId", "path");

-- CreateIndex
CREATE INDEX "comments_socialId_createdAt_idx" ON "public"."comments"("socialId", "createdAt");

-- CreateIndex
CREATE INDEX "comments_authorId_idx" ON "public"."comments"("authorId");

-- CreateIndex
CREATE INDEX "comments_status_idx" ON "public"."comments"("status");

-- CreateIndex
CREATE INDEX "social_flags_socialId_idx" ON "public"."social_flags"("socialId");

-- CreateIndex
CREATE INDEX "social_flags_reporterId_idx" ON "public"."social_flags"("reporterId");

-- CreateIndex
CREATE INDEX "social_mentions_mentionedUserId_idx" ON "public"."social_mentions"("mentionedUserId");

-- CreateIndex
CREATE INDEX "social_mentions_socialId_createdAt_idx" ON "public"."social_mentions"("socialId", "createdAt");

-- CreateIndex
CREATE INDEX "social_reactions_userId_idx" ON "public"."social_reactions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "social_reactions_socialId_userId_kind_key" ON "public"."social_reactions"("socialId", "userId", "kind");

-- CreateIndex
CREATE INDEX "social_shares_sharerId_idx" ON "public"."social_shares"("sharerId");

-- CreateIndex
CREATE INDEX "social_shares_socialId_createdAt_idx" ON "public"."social_shares"("socialId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "social_shares_socialId_sharerId_target_channel_key" ON "public"."social_shares"("socialId", "sharerId", "target", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "socials_docId_key" ON "public"."socials"("docId");

-- CreateIndex
CREATE INDEX "socials_authorId_idx" ON "public"."socials"("authorId");

-- CreateIndex
CREATE INDEX "socials_docId_idx" ON "public"."socials"("docId");

-- CreateIndex
CREATE INDEX "socials_quotedSocialId_idx" ON "public"."socials"("quotedSocialId");

-- CreateIndex
CREATE INDEX "user_credentials_userId_idx" ON "public"."user_credentials"("userId");

-- CreateIndex
CREATE INDEX "user_credentials_userId_kind_idx" ON "public"."user_credentials"("userId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "users_currentAvatarId_key" ON "public"."users"("currentAvatarId");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "public"."users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "visitors_fingerprint_key" ON "public"."visitors"("fingerprint");

-- CreateIndex
CREATE INDEX "visitors_userId_idx" ON "public"."visitors"("userId");

-- AddForeignKey
ALTER TABLE "public"."accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agent_events" ADD CONSTRAINT "agent_events_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "public"."agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agent_turns" ADD CONSTRAINT "agent_turns_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "public"."agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agents" ADD CONSTRAINT "agents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agents" ADD CONSTRAINT "agents_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_chats" ADD CONSTRAINT "ai_chats_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "public"."visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_chats" ADD CONSTRAINT "ai_chats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_messages" ADD CONSTRAINT "ai_messages_aiChatId_fkey" FOREIGN KEY ("aiChatId") REFERENCES "public"."ai_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_usages" ADD CONSTRAINT "ai_usages_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "public"."visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ai_usages" ADD CONSTRAINT "ai_usages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."avatar_events" ADD CONSTRAINT "avatar_events_avatarId_fkey" FOREIGN KEY ("avatarId") REFERENCES "public"."avatars"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."avatar_nfts" ADD CONSTRAINT "avatar_nfts_avatarId_fkey" FOREIGN KEY ("avatarId") REFERENCES "public"."avatars"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."avatar_ownership_verifications" ADD CONSTRAINT "avatar_ownership_verifications_avatarId_fkey" FOREIGN KEY ("avatarId") REFERENCES "public"."avatars"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."avatars" ADD CONSTRAINT "avatars_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_flags" ADD CONSTRAINT "comment_flags_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "public"."comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_flags" ADD CONSTRAINT "comment_flags_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_mentions" ADD CONSTRAINT "comment_mentions_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "public"."comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_mentions" ADD CONSTRAINT "comment_mentions_mentionedUserId_fkey" FOREIGN KEY ("mentionedUserId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_reactions" ADD CONSTRAINT "comment_reactions_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "public"."comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comment_reactions" ADD CONSTRAINT "comment_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_socialId_fkey" FOREIGN KEY ("socialId") REFERENCES "public"."socials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "public"."comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."social_flags" ADD CONSTRAINT "social_flags_socialId_fkey" FOREIGN KEY ("socialId") REFERENCES "public"."socials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."social_flags" ADD CONSTRAINT "social_flags_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."social_mentions" ADD CONSTRAINT "social_mentions_socialId_fkey" FOREIGN KEY ("socialId") REFERENCES "public"."socials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."social_mentions" ADD CONSTRAINT "social_mentions_mentionedUserId_fkey" FOREIGN KEY ("mentionedUserId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."social_reactions" ADD CONSTRAINT "social_reactions_socialId_fkey" FOREIGN KEY ("socialId") REFERENCES "public"."socials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."social_reactions" ADD CONSTRAINT "social_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."social_shares" ADD CONSTRAINT "social_shares_socialId_fkey" FOREIGN KEY ("socialId") REFERENCES "public"."socials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."social_shares" ADD CONSTRAINT "social_shares_sharerId_fkey" FOREIGN KEY ("sharerId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."socials" ADD CONSTRAINT "socials_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."socials" ADD CONSTRAINT "socials_quotedSocialId_fkey" FOREIGN KEY ("quotedSocialId") REFERENCES "public"."socials"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_credentials" ADD CONSTRAINT "user_credentials_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."users" ADD CONSTRAINT "users_currentAvatarId_fkey" FOREIGN KEY ("currentAvatarId") REFERENCES "public"."avatars"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."visitors" ADD CONSTRAINT "visitors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
