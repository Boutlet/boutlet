-- CreateEnum
CREATE TYPE "SocialAttachmentRole" AS ENUM ('inline', 'cover', 'gallery', 'media', 'file');

-- CreateEnum
CREATE TYPE "UserFileEventType" AS ENUM ('upload_requested', 'upload_succeeded', 'upload_failed', 'processing_started', 'processing_succeeded', 'processing_failed', 'attached', 'detached', 'deleted');

-- CreateEnum
CREATE TYPE "UserFileKind" AS ENUM ('image', 'video', 'audio', 'document', 'other');

-- CreateEnum
CREATE TYPE "UserFileStatus" AS ENUM ('pending', 'uploaded', 'processing', 'ready', 'failed', 'deleted');

-- CreateEnum
CREATE TYPE "UserFileVisibility" AS ENUM ('private', 'unlisted', 'protected', 'public');

-- CreateTable
CREATE TABLE "social_attachments" (
    "id" TEXT NOT NULL,
    "socialId" TEXT NOT NULL,
    "userFileId" TEXT NOT NULL,
    "role" "SocialAttachmentRole" NOT NULL DEFAULT 'inline',
    "order" INTEGER NOT NULL DEFAULT 0,
    "docNodeId" VARCHAR(120),
    "snapshot" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "detachedAt" TIMESTAMPTZ,

    CONSTRAINT "social_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_file_events" (
    "id" TEXT NOT NULL,
    "userFileId" TEXT NOT NULL,
    "actorId" TEXT,
    "type" "UserFileEventType" NOT NULL,
    "message" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_file_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_files" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "UserFileKind" NOT NULL DEFAULT 'other',
    "status" "UserFileStatus" NOT NULL DEFAULT 'pending',
    "visibility" "UserFileVisibility" NOT NULL DEFAULT 'private',
    "bucket" VARCHAR(120),
    "region" VARCHAR(50),
    "key" VARCHAR(1024) NOT NULL,
    "url" TEXT,
    "originalName" VARCHAR(260),
    "mimeType" VARCHAR(100),
    "bytes" BIGINT,
    "checksum" VARCHAR(128),
    "ext" VARCHAR(20),
    "width" INTEGER,
    "height" INTEGER,
    "durationMs" INTEGER,
    "pageCount" INTEGER,
    "derivatives" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,

    CONSTRAINT "user_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "social_attachments_socialId_role_order_idx" ON "social_attachments"("socialId", "role", "order");

-- CreateIndex
CREATE INDEX "social_attachments_userFileId_idx" ON "social_attachments"("userFileId");

-- CreateIndex
CREATE INDEX "user_file_events_userFileId_createdAt_idx" ON "user_file_events"("userFileId", "createdAt");

-- CreateIndex
CREATE INDEX "user_file_events_actorId_createdAt_idx" ON "user_file_events"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "user_files_userId_kind_status_createdAt_idx" ON "user_files"("userId", "kind", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "user_files_key_key" ON "user_files"("key");

-- AddForeignKey
ALTER TABLE "social_attachments" ADD CONSTRAINT "social_attachments_socialId_fkey" FOREIGN KEY ("socialId") REFERENCES "socials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_attachments" ADD CONSTRAINT "social_attachments_userFileId_fkey" FOREIGN KEY ("userFileId") REFERENCES "user_files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_file_events" ADD CONSTRAINT "user_file_events_userFileId_fkey" FOREIGN KEY ("userFileId") REFERENCES "user_files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_file_events" ADD CONSTRAINT "user_file_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_files" ADD CONSTRAINT "user_files_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
