-- CreateEnum
CREATE TYPE "AiMessageType" AS ENUM ('text', 'command');

-- AlterTable
ALTER TABLE "ai_messages" ADD COLUMN     "type" "AiMessageType" NOT NULL DEFAULT 'text';
