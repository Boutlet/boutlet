-- CreateEnum
CREATE TYPE "ListingSourceType" AS ENUM ('internalPaywall', 'externalBazaar');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('active', 'hidden', 'soldout', 'archived');

-- CreateEnum
CREATE TYPE "ListingEndReason" AS ENUM ('none', 'soldout', 'endedByTime', 'pausedBySeller', 'archived');

-- CreateTable
CREATE TABLE "Listing" (
    "id" TEXT NOT NULL,
    "sourceType" "ListingSourceType" NOT NULL,
    "status" "ListingStatus" NOT NULL DEFAULT 'active',
    "sellerUserId" TEXT,
    "sellerWallet" VARCHAR(64),
    "sellerName" VARCHAR(120),
    "sellerUrl" TEXT,
    "priceAmount" VARCHAR(64),
    "token" VARCHAR(32),
    "network" VARCHAR(64),
    "chain" VARCHAR(64),
    "payTo" VARCHAR(64),
    "maxSupply" INTEGER,
    "soldCount" INTEGER NOT NULL DEFAULT 0,
    "saleStartsAt" TIMESTAMPTZ,
    "saleEndsAt" TIMESTAMPTZ,
    "endReason" "ListingEndReason" NOT NULL DEFAULT 'none',
    "socialId" TEXT,
    "socialDocId" VARCHAR(100),
    "paywallKey" VARCHAR(100),
    "paywallContentDocId" VARCHAR(100),
    "resourceUrl" TEXT,
    "resourceType" VARCHAR(32),
    "x402Version" INTEGER,
    "acceptsJson" JSONB,
    "metadataJson" JSONB,
    "lastUpdatedAt" TIMESTAMPTZ,
    "discoveredFrom" TEXT,
    "discoveredAt" TIMESTAMPTZ,
    "title" VARCHAR(200),
    "description" TEXT,
    "thumbnailKey" VARCHAR(1024),
    "thumbnailUrl" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Listing_sourceType_status_createdAt_idx" ON "Listing"("sourceType", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Listing_sellerUserId_idx" ON "Listing"("sellerUserId");

-- CreateIndex
CREATE INDEX "Listing_socialId_idx" ON "Listing"("socialId");

-- CreateIndex
CREATE INDEX "Listing_socialDocId_paywallKey_idx" ON "Listing"("socialDocId", "paywallKey");

-- CreateIndex
CREATE INDEX "Listing_resourceUrl_idx" ON "Listing"("resourceUrl");

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_sellerUserId_fkey" FOREIGN KEY ("sellerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
