CREATE TABLE "DriveConnection" (
  "id" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "encryptedRefreshToken" TEXT NOT NULL,
  "encryptedAccessToken" TEXT,
  "accessTokenExpiresAt" TIMESTAMP(3),
  "scopes" JSONB NOT NULL,
  "accountEmail" TEXT,
  "accountName" TEXT,
  "connectedAt" TIMESTAMP(3) NOT NULL,
  "lastCheckedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "rootFolderId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DriveConnection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DriveFolder" (
  "key" TEXT NOT NULL,
  "category" TEXT,
  "folderId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DriveFolder_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "DriveFile" (
  "id" TEXT NOT NULL,
  "driveFileId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "originalName" TEXT,
  "storedName" TEXT,
  "title" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "size" INTEGER,
  "category" TEXT NOT NULL,
  "folderId" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "ownerName" TEXT NOT NULL,
  "ownerKind" TEXT NOT NULL,
  "visibility" TEXT NOT NULL,
  "publicationStatus" TEXT NOT NULL,
  "sharingUrl" TEXT,
  "webContentLink" TEXT,
  "thumbnailLink" TEXT,
  "publicPermissionId" TEXT,
  "uploadedAt" TIMESTAMP(3) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "DriveFile_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DriveFile_driveFileId_key" UNIQUE ("driveFileId")
);

CREATE INDEX "DriveFile_category_idx" ON "DriveFile"("category");
CREATE INDEX "DriveFile_ownerId_idx" ON "DriveFile"("ownerId");
CREATE INDEX "DriveFile_deletedAt_idx" ON "DriveFile"("deletedAt");

CREATE TABLE "DriveAudit" (
  "id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "actorName" TEXT NOT NULL,
  "actorKind" TEXT NOT NULL,
  "driveFileId" TEXT,
  "recordId" TEXT,
  "fileName" TEXT,
  "outcome" TEXT NOT NULL,
  "detail" TEXT,
  "at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DriveAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DriveAudit_at_idx" ON "DriveAudit"("at");
CREATE INDEX "DriveAudit_actorId_idx" ON "DriveAudit"("actorId");
