-- AlterTable
ALTER TABLE "post_paywalls" ADD COLUMN     "thumbnailFileId" VARCHAR(32);

-- AddForeignKey
ALTER TABLE "post_paywalls" ADD CONSTRAINT "post_paywalls_thumbnailFileId_fkey" FOREIGN KEY ("thumbnailFileId") REFERENCES "user_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
