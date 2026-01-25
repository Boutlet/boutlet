/*
  Warnings:

  - A unique constraint covering the columns `[externalPaymentId]` on the table `payments` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "PayerKind" AS ENUM ('user', 'agent', 'external');

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "clientReferenceId" VARCHAR(128),
ADD COLUMN     "externalPaymentId" VARCHAR(128),
ADD COLUMN     "listingId" TEXT,
ADD COLUMN     "payerHandle" VARCHAR(80),
ADD COLUMN     "payerIdentity" JSONB,
ADD COLUMN     "payerKind" "PayerKind" NOT NULL DEFAULT 'user',
ADD COLUMN     "payerName" VARCHAR(120),
ALTER COLUMN "userId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "payments_externalPaymentId_key" ON "payments"("externalPaymentId");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;
