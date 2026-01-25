/*
  Warnings:

  - A unique constraint covering the columns `[sourceType,socialDocId,paywallKey]` on the table `Listing` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Listing_sourceType_socialDocId_paywallKey_key" ON "Listing"("sourceType", "socialDocId", "paywallKey");
