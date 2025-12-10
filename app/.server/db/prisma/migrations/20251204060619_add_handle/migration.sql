/*
  Warnings:

  - A unique constraint covering the columns `[handle]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - Made the column `timezone` on table `agents` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "public"."agents" ALTER COLUMN "timezone" SET NOT NULL;

-- AlterTable
ALTER TABLE "public"."users" ADD COLUMN     "handle" VARCHAR(50);

-- CreateIndex
CREATE UNIQUE INDEX "users_handle_key" ON "public"."users"("handle");
