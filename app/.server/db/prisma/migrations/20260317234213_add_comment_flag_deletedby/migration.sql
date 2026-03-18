/*
  Warnings:

  - You are about to drop the column `resolvedById` on the `comment_flags` table. All the data in the column will be lost.
  - You are about to drop the column `resolvedById` on the `post_flags` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "comment_flags" DROP COLUMN "resolvedById",
ADD COLUMN     "resolvedBy" VARCHAR(32);

-- AlterTable
ALTER TABLE "comments" ADD COLUMN     "deletedBy" VARCHAR(32);

-- AlterTable
ALTER TABLE "post_flags" DROP COLUMN "resolvedById",
ADD COLUMN     "resolvedBy" VARCHAR(32);
