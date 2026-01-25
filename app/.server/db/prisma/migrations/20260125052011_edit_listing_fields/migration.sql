-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "trendedAt" TIMESTAMPTZ,
ADD COLUMN     "trendingScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "trendingUpdatedAt" TIMESTAMPTZ;

-- CreateIndex
CREATE INDEX "Listing_status_trendingScore_trendedAt_idx" ON "Listing"("status", "trendingScore", "trendedAt");
