-- CreateEnum
CREATE TYPE "UserFileDerivativeType" AS ENUM ('thumbnail', 'small', 'medium', 'large', 'xlarge', 'preview', 'hls', 'dash', 'mp4', 'custom');

-- AlterTable
ALTER TABLE "user_files" ADD COLUMN     "blurhash" VARCHAR(120),
ADD COLUMN     "dominantColorHex" VARCHAR(9);

-- CreateTable
CREATE TABLE "user_file_derivatives" (
    "id" TEXT NOT NULL,
    "userFileId" TEXT NOT NULL,
    "type" "UserFileDerivativeType" NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "mimeType" VARCHAR(100),
    "bytes" BIGINT,
    "bucket" VARCHAR(120),
    "region" VARCHAR(50),
    "key" VARCHAR(1024) NOT NULL,
    "url" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_file_derivatives_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_file_derivatives_userFileId_type_idx" ON "user_file_derivatives"("userFileId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "user_file_derivatives_userFileId_type_width_height_key_key" ON "user_file_derivatives"("userFileId", "type", "width", "height", "key");

-- CreateIndex
CREATE UNIQUE INDEX "user_file_derivatives_key_key" ON "user_file_derivatives"("key");

-- AddForeignKey
ALTER TABLE "user_file_derivatives" ADD CONSTRAINT "user_file_derivatives_userFileId_fkey" FOREIGN KEY ("userFileId") REFERENCES "user_files"("id") ON DELETE CASCADE ON UPDATE CASCADE;
