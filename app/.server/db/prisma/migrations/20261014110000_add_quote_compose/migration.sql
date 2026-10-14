CREATE TABLE "quote_draft_slots" (
  "id" VARCHAR(32) NOT NULL,
  "userId" VARCHAR(32) NOT NULL,
  "quotePostId" VARCHAR(32) NOT NULL,
  "activePostId" VARCHAR(32),
  "revision" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "quote_draft_slots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quote_draft_slot_revision_ck" CHECK ("revision" >= 0),
  CONSTRAINT "quote_draft_slot_source_ck" CHECK ("activePostId" IS NULL OR "activePostId" <> "quotePostId")
);
CREATE TABLE "quote_publish_receipts" (
  "id" VARCHAR(32) NOT NULL,
  "userId" VARCHAR(32) NOT NULL,
  "idempotencyKey" VARCHAR(128) NOT NULL,
  "requestHash" VARCHAR(64) NOT NULL,
  "postId" VARCHAR(32) NOT NULL,
  "quotePostId" VARCHAR(32) NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "quote_publish_receipts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quote_publish_receipt_hash_ck" CHECK ("requestHash" ~ '^[a-f0-9]{64}$'),
  CONSTRAINT "quote_publish_receipt_key_ck" CHECK (length(btrim("idempotencyKey")) BETWEEN 16 AND 128)
);
CREATE UNIQUE INDEX "quote_draft_slots_activePostId_key" ON "quote_draft_slots"("activePostId");
CREATE UNIQUE INDEX "quote_draft_slots_userId_quotePostId_key" ON "quote_draft_slots"("userId", "quotePostId");
CREATE INDEX "quote_draft_slots_quotePostId_idx" ON "quote_draft_slots"("quotePostId");
CREATE UNIQUE INDEX "quote_publish_receipts_userId_idempotencyKey_key" ON "quote_publish_receipts"("userId", "idempotencyKey");
CREATE INDEX "quote_publish_receipts_postId_idx" ON "quote_publish_receipts"("postId");
ALTER TABLE "quote_draft_slots" ADD CONSTRAINT "quote_draft_slots_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quote_draft_slots" ADD CONSTRAINT "quote_draft_slots_quotePostId_fkey" FOREIGN KEY ("quotePostId") REFERENCES "posts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "quote_draft_slots" ADD CONSTRAINT "quote_draft_slots_activePostId_fkey" FOREIGN KEY ("activePostId") REFERENCES "posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "quote_publish_receipts" ADD CONSTRAINT "quote_publish_receipts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
