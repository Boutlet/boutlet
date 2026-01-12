/*
  Warnings:

  - A unique constraint covering the columns `[socialId,docNodeId,userFileId]` on the table `social_attachments` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "social_attachments_socialId_docNodeId_userFileId_key" ON "social_attachments"("socialId", "docNodeId", "userFileId");
