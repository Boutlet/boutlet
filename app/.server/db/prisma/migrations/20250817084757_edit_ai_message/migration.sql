/*
  Warnings:

  - The values [assistant] on the enum `AiRole` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `usedData` on the `ai_messages` table. All the data in the column will be lost.
  - You are about to drop the column `usedTools` on the `ai_messages` table. All the data in the column will be lost.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "AiRole_new" AS ENUM ('user', 'model', 'system');
ALTER TABLE "ai_messages" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "ai_messages" ALTER COLUMN "role" TYPE "AiRole_new" USING ("role"::text::"AiRole_new");
ALTER TYPE "AiRole" RENAME TO "AiRole_old";
ALTER TYPE "AiRole_new" RENAME TO "AiRole";
DROP TYPE "AiRole_old";
ALTER TABLE "ai_messages" ALTER COLUMN "role" SET DEFAULT 'user';
COMMIT;

-- AlterTable
ALTER TABLE "ai_messages" DROP COLUMN "usedData",
DROP COLUMN "usedTools";
