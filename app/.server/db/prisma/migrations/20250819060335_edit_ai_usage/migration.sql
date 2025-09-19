/*
  Warnings:

  - You are about to drop the column `dailyLimit` on the `ai_usages` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "AiPlanType" AS ENUM ('free', 'pro', 'enterprise');

-- AlterTable
ALTER TABLE "ai_usages" DROP COLUMN "dailyLimit",
ADD COLUMN     "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "dailyAnswers" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "dailyFreeTokens" INTEGER DEFAULT 10000,
ADD COLUMN     "dailyMaxTokens" INTEGER DEFAULT 100000,
ADD COLUMN     "lastBlockAt" TIMESTAMPTZ,
ADD COLUMN     "lastUnblockAt" TIMESTAMPTZ,
ADD COLUMN     "planChangedAt" TIMESTAMPTZ,
ADD COLUMN     "planType" "AiPlanType" NOT NULL DEFAULT 'free',
ADD COLUMN     "totalAnswers" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "firstUsedAt" DROP NOT NULL,
ALTER COLUMN "firstUsedAt" DROP DEFAULT,
ALTER COLUMN "lastUsedAt" DROP NOT NULL,
ALTER COLUMN "lastUsedAt" DROP DEFAULT;
