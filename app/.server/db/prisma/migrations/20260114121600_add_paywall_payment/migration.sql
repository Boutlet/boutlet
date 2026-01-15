-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('x402', 'ap2', 'onchain');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'succeeded', 'failed', 'canceled', 'expired', 'refunded');

-- CreateEnum
CREATE TYPE "PaymentTargetType" AS ENUM ('socialPaywallContent');

-- CreateEnum
CREATE TYPE "PaywallAccessStatus" AS ENUM ('active', 'revoked', 'expired');

-- AlterTable
ALTER TABLE "socials" ADD COLUMN     "hasPaywallBlock" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "targetType" "PaymentTargetType" NOT NULL,
    "targetId" VARCHAR(100) NOT NULL,
    "socialId" TEXT,
    "socialDocId" VARCHAR(100),
    "paywallKey" VARCHAR(100),
    "amount" VARCHAR(64) NOT NULL,
    "token" VARCHAR(32) NOT NULL,
    "network" VARCHAR(32) NOT NULL,
    "payTo" VARCHAR(64) NOT NULL,
    "sellerUserId" TEXT,
    "requestId" VARCHAR(128),
    "receiptHash" VARCHAR(128),
    "txHash" VARCHAR(100),
    "payerAddress" VARCHAR(64),
    "raw" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_paywall_access" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "socialId" TEXT,
    "socialDocId" VARCHAR(100) NOT NULL,
    "paywallContentDocId" VARCHAR(100) NOT NULL,
    "paywallKey" VARCHAR(100) NOT NULL,
    "paymentId" TEXT,
    "status" "PaywallAccessStatus" NOT NULL DEFAULT 'active',
    "grantedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ,
    "revokedAt" TIMESTAMPTZ,
    "metadata" JSONB,

    CONSTRAINT "social_paywall_access_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payments_requestId_key" ON "payments"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "payments_receiptHash_key" ON "payments"("receiptHash");

-- CreateIndex
CREATE UNIQUE INDEX "payments_txHash_key" ON "payments"("txHash");

-- CreateIndex
CREATE INDEX "payments_userId_status_idx" ON "payments"("userId", "status");

-- CreateIndex
CREATE INDEX "payments_method_status_idx" ON "payments"("method", "status");

-- CreateIndex
CREATE INDEX "payments_sellerUserId_status_idx" ON "payments"("sellerUserId", "status");

-- CreateIndex
CREATE INDEX "payments_targetType_targetId_idx" ON "payments"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "payments_socialId_idx" ON "payments"("socialId");

-- CreateIndex
CREATE INDEX "payments_socialDocId_idx" ON "payments"("socialDocId");

-- CreateIndex
CREATE INDEX "payments_paywallKey_idx" ON "payments"("paywallKey");

-- CreateIndex
CREATE INDEX "social_paywall_access_userId_status_idx" ON "social_paywall_access"("userId", "status");

-- CreateIndex
CREATE INDEX "social_paywall_access_socialId_idx" ON "social_paywall_access"("socialId");

-- CreateIndex
CREATE INDEX "social_paywall_access_socialDocId_idx" ON "social_paywall_access"("socialDocId");

-- CreateIndex
CREATE INDEX "social_paywall_access_paywallKey_idx" ON "social_paywall_access"("paywallKey");

-- CreateIndex
CREATE UNIQUE INDEX "social_paywall_access_userId_paywallContentDocId_key" ON "social_paywall_access"("userId", "paywallContentDocId");

-- CreateIndex
CREATE UNIQUE INDEX "social_paywall_access_userId_socialDocId_paywallKey_key" ON "social_paywall_access"("userId", "socialDocId", "paywallKey");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_socialId_fkey" FOREIGN KEY ("socialId") REFERENCES "socials"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_sellerUserId_fkey" FOREIGN KEY ("sellerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_paywall_access" ADD CONSTRAINT "social_paywall_access_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_paywall_access" ADD CONSTRAINT "social_paywall_access_socialId_fkey" FOREIGN KEY ("socialId") REFERENCES "socials"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_paywall_access" ADD CONSTRAINT "social_paywall_access_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
