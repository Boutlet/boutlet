/*
  Warnings:

  - A unique constraint covering the columns `[fingerprint]` on the table `visitors` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `fingerprint` to the `visitors` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "visitors" ADD COLUMN     "fingerprint" VARCHAR(100) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "visitors_fingerprint_key" ON "visitors"("fingerprint");
