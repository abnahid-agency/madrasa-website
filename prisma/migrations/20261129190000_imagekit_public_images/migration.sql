CREATE TABLE "ImageKitAsset" (
  "id" TEXT NOT NULL,
  "imageKitFileId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "filePath" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "category" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "ownerName" TEXT NOT NULL,
  "uploadedAt" TIMESTAMP(3) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "ImageKitAsset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ImageKitAsset_imageKitFileId_key" ON "ImageKitAsset"("imageKitFileId");
CREATE INDEX "ImageKitAsset_category_idx" ON "ImageKitAsset"("category");
CREATE INDEX "ImageKitAsset_ownerId_idx" ON "ImageKitAsset"("ownerId");
CREATE INDEX "ImageKitAsset_deletedAt_idx" ON "ImageKitAsset"("deletedAt");

ALTER TABLE "Teacher"
  ADD COLUMN "photoProvider" TEXT NOT NULL DEFAULT 'drive';
