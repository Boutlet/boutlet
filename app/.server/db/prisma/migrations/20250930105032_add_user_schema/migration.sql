/*
  Warnings:

  - A unique constraint covering the columns `[userId]` on the table `ai_usages` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "ChainNamespace" AS ENUM ('EVM', 'UTXO', 'SOLANA', 'COSMOS', 'TRON', 'APTOS', 'SUI', 'OTHER');

-- CreateEnum
CREATE TYPE "AddressKind" AS ENUM ('EOA', 'CONTRACT', 'BTC_P2PKH', 'BTC_P2SH', 'BTC_P2WPKH', 'BTC_P2WSH', 'BTC_P2TR', 'XPUB', 'OTHER');

-- CreateEnum
CREATE TYPE "AddressVisibility" AS ENUM ('PUBLIC', 'UNLISTED', 'PRIVATE');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('NONE', 'PENDING', 'VERIFIED', 'FAILED');

-- CreateEnum
CREATE TYPE "VerificationMethod" AS ENUM ('NONE', 'SIGN_MESSAGE', 'ONCHAIN_TX', 'DNS_TXT', 'OTHER');

-- CreateEnum
CREATE TYPE "CredentialKind" AS ENUM ('password', 'totp', 'webAuthn', 'oauth', 'apiToken', 'serviceAccount');

-- CreateEnum
CREATE TYPE "SocialStatus" AS ENUM ('draft', 'published', 'archived');

-- CreateEnum
CREATE TYPE "UserKind" AS ENUM ('human', 'agent');

-- AlterTable
ALTER TABLE "ai_chats" ADD COLUMN     "userId" TEXT;

-- AlterTable
ALTER TABLE "ai_usages" ADD COLUMN     "userId" TEXT,
ALTER COLUMN "visitorId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "visitors" ADD COLUMN     "userId" TEXT,
ALTER COLUMN "landingPage" SET DATA TYPE TEXT,
ALTER COLUMN "landingSearch" SET DATA TYPE TEXT,
ALTER COLUMN "currentPage" SET DATA TYPE TEXT,
ALTER COLUMN "currentSearch" SET DATA TYPE TEXT;

-- CreateTable
CREATE TABLE "user_accounts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "namespace" "ChainNamespace" NOT NULL,
    "network" VARCHAR(100) NOT NULL,
    "chainId" BIGINT,
    "address" VARCHAR(100) NOT NULL,
    "addressChecksum" VARCHAR(100),
    "kind" "AddressKind" NOT NULL,
    "label" VARCHAR(100),
    "visibility" "AddressVisibility" NOT NULL DEFAULT 'PUBLIC',
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'NONE',
    "verificationMethod" "VerificationMethod" NOT NULL DEFAULT 'NONE',
    "verifiedAt" TIMESTAMPTZ,
    "verificationProof" JSONB,
    "metadata" JSONB,

    CONSTRAINT "user_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_credentials" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "CredentialKind" NOT NULL,
    "label" VARCHAR(100),
    "provider" VARCHAR(50),
    "identifier" VARCHAR(320),
    "secretHash" TEXT,
    "publicData" JSONB,
    "lastUsedAt" TIMESTAMPTZ,
    "scopes" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "expiresAt" TIMESTAMPTZ,
    "revokedAt" TIMESTAMPTZ,
    "rotatedAt" TIMESTAMPTZ,
    "metadata" JSONB,

    CONSTRAINT "user_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_socials" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "docId" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "visibility" BOOLEAN NOT NULL DEFAULT true,
    "status" "SocialStatus" NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMPTZ,
    "commentCount" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,

    CONSTRAINT "user_socials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "kind" "UserKind" NOT NULL DEFAULT 'human',
    "email" VARCHAR(320) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "metadata" JSONB,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_accounts_userId_idx" ON "user_accounts"("userId");

-- CreateIndex
CREATE INDEX "user_accounts_namespace_network_idx" ON "user_accounts"("namespace", "network");

-- CreateIndex
CREATE UNIQUE INDEX "user_accounts_namespace_network_chainId_address_key" ON "user_accounts"("namespace", "network", "chainId", "address");

-- CreateIndex
CREATE INDEX "user_credentials_userId_idx" ON "user_credentials"("userId");

-- CreateIndex
CREATE INDEX "user_credentials_userId_kind_idx" ON "user_credentials"("userId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "user_socials_docId_key" ON "user_socials"("docId");

-- CreateIndex
CREATE INDEX "user_socials_userId_idx" ON "user_socials"("userId");

-- CreateIndex
CREATE INDEX "user_socials_docId_idx" ON "user_socials"("docId");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usages_userId_key" ON "ai_usages"("userId");

-- AddForeignKey
ALTER TABLE "ai_chats" ADD CONSTRAINT "ai_chats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usages" ADD CONSTRAINT "ai_usages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_accounts" ADD CONSTRAINT "user_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_credentials" ADD CONSTRAINT "user_credentials_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_socials" ADD CONSTRAINT "user_socials_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
