ALTER TABLE "Notice"
  ADD COLUMN "language" TEXT NOT NULL DEFAULT 'bn',
  ADD COLUMN "summary" TEXT,
  ADD COLUMN "attachmentFileId" TEXT;

CREATE INDEX "Notice_attachmentFileId_idx" ON "Notice"("attachmentFileId");

ALTER TABLE "Notice"
  ADD CONSTRAINT "Notice_attachmentFileId_fkey"
  FOREIGN KEY ("attachmentFileId") REFERENCES "DriveFile"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
